<script setup lang="ts">
import {computed, ref, watch, watchPostEffect} from 'vue';
import {sheetColumn, type ViewerSheet} from '../../services/viewerTable';

const props = defineProps<{
  sheet: ViewerSheet;
  /** Preview-only width overrides for the current sheet. */
  columnWidths?: ReadonlyMap<number, number>;
}>();
const emit = defineEmits<{
  /** Applies a width in CSS pixels, or restores the standard width when omitted. */
  'resize-column': [column: number, width?: number];
}>();
const rowHeight = 28;
const columnWidth = 96;
const minColumnWidth = 32;
const maxColumnWidth = 1200;
const gutterWidth = 46;
const overscan = 4;
const scroller = ref<HTMLElement>();
const viewport = ref({width: 0, height: 0});
const scrollTop = ref(0);
const drag = ref<{
  id: number;
  column: number;
  startX: number;
  width: number;
  scale: number;
}>();

const dataColumns = computed(() =>
  props.sheet.rows.reduce((count, row) => Math.max(count, row.length), 0)
);
const columnSizes = computed(() => {
  const sizes: number[] = [];
  let usedWidth = gutterWidth;
  let explicitColumns = dataColumns.value;
  for (const column of props.columnWidths?.keys() ?? [])
    explicitColumns = Math.max(explicitColumns, column + 1);
  for (let column = 0; column < explicitColumns; column++) {
    const size = props.columnWidths?.get(column) ?? columnWidth;
    sizes.push(size);
    usedWidth += size;
  }
  // Blank columns fill the viewport; the trailing partial track adds no overflow.
  while (usedWidth < viewport.value.width) {
    const size = Math.min(columnWidth, viewport.value.width - usedWidth);
    sizes.push(size);
    usedWidth += size;
  }
  return sizes;
});
const width = computed(() =>
  columnSizes.value.reduce((sum, size) => sum + size, gutterWidth)
);
const columns = computed(() => columnSizes.value.length);
const height = computed(() =>
  Math.max(
    rowHeight + props.sheet.rows.length * rowHeight,
    viewport.value.height
  )
);
const rows = computed(() => Math.ceil((height.value - rowHeight) / rowHeight));
const firstRow = computed(() =>
  Math.max(0, Math.floor(scrollTop.value / rowHeight) - overscan)
);
const lastRow = computed(() =>
  Math.min(
    rows.value,
    Math.ceil((scrollTop.value + viewport.value.height) / rowHeight) + overscan
  )
);
const visibleRows = computed(() =>
  Array.from(
    {length: Math.max(0, lastRow.value - firstRow.value)},
    (_, offset) => firstRow.value + offset
  )
);
const columnTracks = computed(() =>
  [gutterWidth, ...columnSizes.value].map((size) => size + 'px').join(' ')
);

function beginResize(column: number, event: PointerEvent) {
  if (event.button !== 0 || drag.value) return;
  const handle = event.currentTarget as HTMLElement;
  const width = columnSizes.value[column];
  if (width === undefined) return;
  event.preventDefault();
  handle.focus({preventScroll: true});
  handle.setPointerCapture(event.pointerId);
  const scale = handle.getBoundingClientRect().width / handle.offsetWidth;
  drag.value = {
    id: event.pointerId,
    column,
    startX: event.clientX,
    width,
    scale:
      (scale || 1) * (getComputedStyle(handle).direction === 'rtl' ? -1 : 1),
  };
}

function setColumnWidth(column: number, width: number) {
  emit(
    'resize-column',
    column,
    Math.max(minColumnWidth, Math.min(maxColumnWidth, Math.round(width)))
  );
}

function resizeWithPointer(event: PointerEvent) {
  const current = drag.value;
  if (!current || current.id !== event.pointerId) return;
  setColumnWidth(
    current.column,
    current.width + (event.clientX - current.startX) / current.scale
  );
}

function endResize(event: PointerEvent) {
  if (drag.value?.id === event.pointerId) drag.value = undefined;
}

function resizeWithKey(column: number, event: KeyboardEvent) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const direction = getComputedStyle(
    event.currentTarget as HTMLElement
  ).direction;
  const step =
    (event.key === 'ArrowRight' ? 8 : -8) * (direction === 'rtl' ? -1 : 1);
  setColumnWidth(column, (columnSizes.value[column] ?? columnWidth) + step);
}

function syncViewport(element: HTMLElement) {
  viewport.value = {width: element.clientWidth, height: element.clientHeight};
  scrollTop.value = element.scrollTop;
}

watchPostEffect((cleanup) => {
  const element = scroller.value;
  if (!element) return;
  syncViewport(element);
  const observer = new ResizeObserver(() => syncViewport(element));
  observer.observe(element);
  cleanup(() => observer.disconnect());
});

watch(
  () => props.sheet,
  () => {
    if (scroller.value) scroller.value.scrollTo(0, 0);
    scrollTop.value = 0;
  }
);
</script>

<template>
  <div class="frame-viewer-worksheet">
    <div
      ref="scroller"
      class="frame-viewer-grid-scroll"
      tabindex="0"
      role="region"
      :aria-label="sheet.name + ' cells'"
      @scroll.passive="
        scrollTop = ($event.currentTarget as HTMLElement).scrollTop
      "
    >
      <div
        class="frame-viewer-grid"
        role="table"
        :aria-label="sheet.name"
        :aria-rowcount="rows + 1"
        :aria-colcount="columns + 1"
        :style="{
          width: width + 'px',
          height: height + 'px',
          '--_viewer-grid-columns': columnTracks,
          '--_viewer-grid-row-height': rowHeight + 'px',
        }"
      >
        <div
          class="frame-viewer-grid-header frame-viewer-grid-row"
          role="row"
          aria-rowindex="1"
        >
          <div
            class="frame-viewer-grid-cell frame-viewer-grid-row-heading"
            role="columnheader"
            aria-label="Row"
          ></div>
          <div
            v-for="(size, column) in columnSizes"
            :key="column"
            class="frame-viewer-grid-cell frame-viewer-grid-column-heading"
            role="columnheader"
            :aria-label="sheetColumn(column)"
          >
            {{ sheetColumn(column) }}
            <span
              v-if="
                size >= columnWidth ||
                column < dataColumns ||
                columnWidths?.has(column)
              "
              class="frame-viewer-column-resize"
              role="separator"
              tabindex="0"
              aria-orientation="vertical"
              :aria-label="'Resize column ' + sheetColumn(column)"
              :aria-valuemin="minColumnWidth"
              :aria-valuemax="maxColumnWidth"
              :aria-valuenow="size"
              :aria-valuetext="size + ' pixels'"
              :data-resizing="drag?.column === column || undefined"
              @pointerdown="beginResize(column, $event)"
              @pointermove="resizeWithPointer"
              @lostpointercapture="endResize"
              @keydown="resizeWithKey(column, $event)"
              @dblclick="emit('resize-column', column)"
            ></span>
          </div>
        </div>
        <div
          v-for="row in visibleRows"
          :key="row"
          class="frame-viewer-grid-data frame-viewer-grid-row"
          role="row"
          :aria-rowindex="row + 2"
          :style="{
            top: (row + 1) * rowHeight + 'px',
            height: Math.min(rowHeight, height - (row + 1) * rowHeight) + 'px',
          }"
        >
          <div
            class="frame-viewer-grid-cell frame-viewer-grid-row-heading"
            role="rowheader"
            >{{ row + 1 }}</div
          >
          <div
            v-for="column in columns"
            :key="column"
            class="frame-viewer-grid-cell"
            role="cell"
            :title="sheet.rows[row]?.[column - 1] || undefined"
            >{{ sheet.rows[row]?.[column - 1] }}</div
          >
        </div>
      </div>
    </div>
    <p v-if="sheet.truncated" class="frame-viewer-grid-limit" role="status">
      Preview limited to the first 5,000 rows and 100 columns.
    </p>
  </div>
</template>

<style scoped lang="scss">
.frame-viewer-worksheet {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}

.frame-viewer-grid-scroll {
  flex: 1;
  min-height: 0;
  min-width: 0;
  overflow: auto;
  /* Background of the sheet grid viewport. @token --frame-canvas */
  --_frame-default-canvas-background: #101112;
  background: var(--frame-canvas, var(--_frame-default-canvas-background));
}

.frame-viewer-grid-scroll:focus-visible {
  outline-offset: -2px;
}

.frame-viewer-grid {
  position: relative;
}

.frame-viewer-grid-row {
  display: grid;
  grid-template-columns: var(--_viewer-grid-columns);
}

.frame-viewer-grid-header {
  position: sticky;
  z-index: 2;
  top: 0;
  height: var(--_viewer-grid-row-height);
}

.frame-viewer-grid-data {
  position: absolute;
  inset-inline: 0;
}

.frame-viewer-grid-cell {
  box-sizing: border-box;
  min-width: 0;
  padding-inline: min(8px, 12%);
  overflow: hidden;
  /* Color of the dividers between cells. @token --frame-line */
  --_frame-default-line-border-inline-end: #333;
  border-inline-end: 1px solid
    var(--frame-line, var(--_frame-default-line-border-inline-end));
  /* Color of the dividers between cells. @token --frame-line */
  --_frame-default-line-border-block-end: #333;
  border-block-end: 1px solid
    var(--frame-line, var(--_frame-default-line-border-block-end));
  line-height: calc(var(--_viewer-grid-row-height) - 1px);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.frame-viewer-grid-header,
.frame-viewer-grid-row-heading {
  /* Background of the sheet row and column headings. @token --frame-surface */
  --_frame-default-surface-background: #181818;
  background: var(--frame-surface, var(--_frame-default-surface-background));
  text-align: center;
  font-weight: 600;
}

.frame-viewer-grid-row-heading {
  position: sticky;
  z-index: 1;
  inset-inline-start: 0;
}

.frame-viewer-grid-column-heading {
  position: relative;
}

.frame-viewer-column-resize {
  position: absolute;
  inset-block: 0;
  inset-inline-end: 0;
  inline-size: 8px;
  cursor: col-resize;
  touch-action: none;
}

.frame-viewer-column-resize:is(:hover, :focus-visible, [data-resizing]) {
  /* Highlight the draggable edge of the column header. @token --frame-accent @context */
  border-inline-end: 2px solid var(--frame-accent);
  outline-offset: -2px;
}

.frame-viewer-grid-limit {
  /* Outer spacing of the sheet preview limit notice. @token --frame-gap */
  --_frame-default-gap-margin: 6px;
  margin: var(--frame-gap, var(--_frame-default-gap-margin));
}
</style>
