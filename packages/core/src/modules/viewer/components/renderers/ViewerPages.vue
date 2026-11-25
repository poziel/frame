<script setup lang="ts">
import {
  computed,
  inject,
  nextTick,
  onBeforeUnmount,
  onMounted,
  ref,
  watch,
} from 'vue';
import FrameIcon from '../../../../components/data-display/FrameIcon.vue';
import {viewerChromeKey} from '../viewerChrome';

interface PageSize {

  width: number;

  height: number;
}

const props = defineProps<{sizes: readonly PageSize[]}>();
const chrome = inject(viewerChromeKey);
const actions = chrome?.actions;
const navigation = chrome?.navigation;
const viewport = ref<HTMLElement>();
const available = ref({width: 0, height: 0});
const page = ref(0);
const zoom = ref(1);
const fit = ref(false);
const spread = ref(false);
const visible = ref(new Set<number>());
const pages = new Map<number, HTMLElement>();
const gap = 16;
const inset = computed(() => (navigation?.value ? 52 : gap));
let observer: IntersectionObserver | undefined;
let resize: ResizeObserver | undefined;
const perRow = computed(() => (spread.value ? 2 : 1));
const rows = computed(() =>
  Array.from(
    {length: Math.ceil(props.sizes.length / perRow.value)},
    (_, index) =>
      props.sizes.slice(index * perRow.value, (index + 1) * perRow.value)
  )
);
const scales = computed(() =>
  rows.value.map((row) => {
    if (!fit.value || !available.value.width || !available.value.height)
      return zoom.value;
    const width = row.reduce((sum, size) => sum + size.width, 0);
    const height = Math.max(...row.map((size) => size.height));
    return Math.min(
      3,
      Math.max(1, available.value.width - gap * (row.length + 1)) / width,
      Math.max(1, available.value.height - inset.value * 2) / height
    );
  })
);
const percent = computed(() =>
  Math.round((scales.value[Math.floor(page.value / perRow.value)] ?? 1) * 100)
);
const lastPage = computed(() =>
  Math.min(page.value + perRow.value, props.sizes.length)
);

function registerPage(index: number, element: Element | null) {
  const previous = pages.get(index);
  if (previous === element) return;
  if (previous) observer?.unobserve(previous);
  if (element instanceof HTMLElement) {
    pages.set(index, element);
    observer?.observe(element);
  } else {
    pages.delete(index);
    visible.value.delete(index);
  }
}

function updatePage() {
  const root = viewport.value;
  if (!root || !props.sizes.length) return;
  const bottom =
    root.scrollTop > 0 &&
    root.scrollHeight - root.clientHeight - root.scrollTop <= 1;
  if (bottom) {
    page.value = (rows.value.length - 1) * perRow.value;
    return;
  }
  const reference = root.scrollTop + inset.value + 1;
  let low = 0;
  let high = rows.value.length - 1;
  while (low < high) {
    const mid = Math.ceil((low + high) / 2);
    const current = pages.get(mid * perRow.value);
    if (current && current.offsetTop <= reference) low = mid;
    else high = mid - 1;
  }
  page.value = low * perRow.value;
}

function goToPage(index: number) {
  const root = viewport.value;
  const first = Math.floor(index / perRow.value) * perRow.value;
  const target = pages.get(first);
  if (!root || !target) return;
  root.scrollTop = target.offsetTop - inset.value;
  page.value = first;
}

async function changeLayout(update: () => void) {
  const current = page.value;
  update();
  await nextTick();
  goToPage(current);
}

function stepZoom(step: number) {
  void changeLayout(() => {
    zoom.value = Math.max(0.25, Math.min(3, percent.value / 100 + step));
    fit.value = false;
  });
}

onMounted(() => {
  const root = viewport.value;
  if (!root) return;
  const measure = () => {
    available.value = {width: root.clientWidth, height: root.clientHeight};
  };
  resize = new ResizeObserver(measure);
  resize.observe(root);
  measure();
  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const index = Number((entry.target as HTMLElement).dataset.page);
        if (entry.isIntersecting) visible.value.add(index);
        else visible.value.delete(index);
      }
    },
    {root, rootMargin: '400px 0px'}
  );
  for (const element of pages.values()) observer.observe(element);
});
watch(
  () => props.sizes,
  () => {
    page.value = 0;
    if (viewport.value) viewport.value.scrollTop = 0;
  }
);
onBeforeUnmount(() => {
  observer?.disconnect();
  resize?.disconnect();
});
</script>

<template>
  <div class="frame-viewer-pages">
    <Teleport :to="actions ?? 'body'" :disabled="!actions">
      <div
        class="frame-viewer-toolbar frame-viewer-control-row"
        role="group"
        aria-label="Page layout and zoom"
      >
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button"
          :class="{'frame-overlay-surface': actions}"
          aria-label="Zoom out"
          title="Zoom out"
          :disabled="percent <= 25"
          @click="stepZoom(-0.25)"
          ><FrameIcon name="remove" :size="14"
        /></button>
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface frame-viewer-zoom"
          :class="{'frame-overlay-surface': actions}"
          aria-label="Actual size"
          title="Reset to actual size"
          @click="
            changeLayout(() => {
              fit = false;
              zoom = 1;
            })
          "
          >{{ percent }}%</button
        >
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button"
          :class="{'frame-overlay-surface': actions}"
          aria-label="Zoom in"
          title="Zoom in"
          :disabled="percent >= 300"
          @click="stepZoom(0.25)"
          ><FrameIcon name="add" :size="14"
        /></button>
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface"
          :class="{'frame-overlay-surface': actions}"
          :aria-pressed="fit"
          @click="changeLayout(() => (fit = !fit))"
          >Fit page</button
        >
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface"
          :class="{'frame-overlay-surface': actions}"
          :aria-pressed="spread"
          @click="
            changeLayout(() => {
              spread = !spread;
              if (spread) fit = true;
            })
          "
          >Two pages</button
        >
      </div>
    </Teleport>
    <div
      ref="viewport"
      class="frame-viewer-page-scroll"
      tabindex="0"
      role="region"
      aria-label="Document pages"
      :style="{
        '--_viewer-page-gap': gap + 'px',
        '--_viewer-page-inset': inset + 'px',
      }"
      @scroll.passive="updatePage"
    >
      <div
        v-for="(row, rowIndex) in rows"
        :key="perRow + '-' + rowIndex"
        class="frame-viewer-page-row"
      >
        <div
          v-for="(size, column) in row"
          :key="column"
          :ref="
            (element) =>
              registerPage(
                rowIndex * perRow + column,
                element as Element | null
              )
          "
          class="frame-viewer-paper"
          :data-page="rowIndex * perRow + column"
          :style="{
            width: size.width * scales[rowIndex]! + 'px',
            height: size.height * scales[rowIndex]! + 'px',
          }"
        >
          <slot
            v-if="visible.has(rowIndex * perRow + column)"
            :index="rowIndex * perRow + column"
            :scale="scales[rowIndex]!"
          />
        </div>
      </div>
    </div>
    <Teleport :to="navigation ?? 'body'" :disabled="!navigation">
      <nav
        class="frame-viewer-toolbar frame-viewer-control-row frame-viewer-page-controls"
        aria-label="Page navigation"
      >
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button"
          :class="{'frame-overlay-surface': navigation}"
          aria-label="Previous page"
          title="Previous page"
          :disabled="page === 0"
          @click="goToPage(page - perRow)"
          ><FrameIcon name="chevron-up" :size="14"
        /></button>
        <span
          class="frame-viewer-control-surface"
          :class="{'frame-overlay-surface': navigation}"
          aria-live="polite"
          >Page {{ page + 1
          }}<template v-if="page + 1 < lastPage">–{{ lastPage }}</template> of
          {{ sizes.length }}</span
        >
        <button
          type="button"
          class="frame-viewer-button frame-viewer-control-surface frame-viewer-icon-button"
          :class="{'frame-overlay-surface': navigation}"
          aria-label="Next page"
          title="Next page"
          :disabled="lastPage >= sizes.length"
          @click="goToPage(page + perRow)"
          ><FrameIcon name="chevron-down" :size="14"
        /></button>
      </nav>
    </Teleport>
  </div>
</template>

<style scoped lang="scss">
.frame-viewer-pages {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
}
.frame-viewer-page-scroll {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden auto;
  overscroll-behavior: contain;
  scrollbar-gutter: stable both-edges;
  padding-block: var(--_viewer-page-inset);
}
.frame-viewer-page-row {
  display: flex;
  justify-content: center;
  gap: var(--_viewer-page-gap);
}
.frame-viewer-page-row + .frame-viewer-page-row {
  margin-block-start: var(--_viewer-page-gap);
}
.frame-viewer-paper {
  flex: none;
  overflow: hidden;
  background: white;
  color: #222;
}
.frame-viewer-page-controls {
  justify-content: center;
}
</style>
