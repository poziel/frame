<script setup lang="ts">
import {computed, reactive, ref, watch} from 'vue';
import FrameTabs from '../../../../components/navigation/FrameTabs.vue';
import type {ViewerSheet} from '../../services/viewerTable';
import ViewerSheetGrid from './ViewerSheetGrid.vue';

const props = defineProps<{
  sheets: readonly ViewerSheet[];
  /** Displays worksheet tabs for an Excel workbook, including single-sheet files. */
  workbook?: boolean;
}>();

const selected = ref<string | number>(0);
const columnWidths = reactive(new Map<number, Map<number, number>>());

function resizeColumn(sheet: number, column: number, width?: number) {
  let widths = columnWidths.get(sheet);
  if (!widths) {
    widths = reactive(new Map<number, number>());
    columnWidths.set(sheet, widths);
  }
  if (width === undefined) widths.delete(column);
  else widths.set(column, width);
}
const tabs = computed(() =>
  props.sheets.map((sheet, index) => ({value: index, label: sheet.name}))
);
watch(
  () => props.sheets,
  () => {
    selected.value = 0;
    columnWidths.clear();
  }
);
</script>

<template>
  <FrameTabs
    v-if="workbook && tabs.length"
    v-model="selected"
    :items="tabs"
    label="Worksheets"
    class="frame-viewer-worksheets"
  >
    <template #content="{item}">
      <ViewerSheetGrid
        :sheet="sheets[Number(item.value)]!"
        :column-widths="columnWidths.get(Number(item.value))"
        @resize-column="
          (column, width) => resizeColumn(Number(item.value), column, width)
        "
      />
    </template>
  </FrameTabs>
  <ViewerSheetGrid
    v-else-if="sheets[0]"
    :sheet="sheets[0]"
    :column-widths="columnWidths.get(0)"
    @resize-column="(column, width) => resizeColumn(0, column, width)"
  />
  <p v-else role="status">There are no readable sheets.</p>
</template>

<style scoped lang="scss">
.frame-viewer-worksheets {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-height: 0;
  min-width: 0;
  overflow: hidden;
  /* Keep adjacent worksheet tabs aligned along the footer. @token --frame-tabs-gap */
  --frame-tabs-gap: 0;
  /* Extend the worksheet preview to the edges of its tab panel. @token --frame-tabs-content-padding */
  --frame-tabs-content-padding: 0;
  /* Use the worksheet footer top divider as the tab baseline. @token --frame-tabs-list-border */
  --frame-tabs-list-border: 0;
  /* Inset worksheet labels within their tabs. @token --frame-tabs-trigger-padding */
  --frame-tabs-trigger-padding: 4px 14px;
  /* Worksheet canvas color used for the active and hovered tabs. @token --frame-canvas */
  --_frame-default-canvas-tabs-trigger-selected-background: #101112;
  /* Continue the worksheet surface into the selected tab. @token --frame-tabs-trigger-selected-background */
  --frame-tabs-trigger-selected-background: var(
    --frame-canvas,
    var(--_frame-default-canvas-tabs-trigger-selected-background)
  );
  /* Worksheet canvas color used for the active and hovered tabs. @token --frame-canvas */
  --_frame-default-canvas-tabs-trigger-hover-background: #101112;
  /* Highlight a worksheet tab on hover. @token --frame-tabs-trigger-hover-background */
  --frame-tabs-trigger-hover-background: var(
    --frame-canvas,
    var(--_frame-default-canvas-tabs-trigger-hover-background)
  );
}

.frame-viewer-worksheets > :deep(.frame-tabs-content:not([hidden])) {
  display: flex;
  flex: 1;
  order: -1;
  min-height: 0;
  min-width: 0;
}

.frame-viewer-worksheets > :deep(.frame-tabs-list) {
  flex: none;
  /* Background of the worksheet tab strip. @token --frame-surface */
  --_frame-default-surface-background: #181818;
  background: var(--frame-surface, var(--_frame-default-surface-background));
  /* Border color around the worksheet tabs. @token --frame-line */
  --_frame-default-line-border-block-start: #333;
  border-block-start: 1px solid
    var(--frame-line, var(--_frame-default-line-border-block-start));
}

.frame-viewer-worksheets :deep(.frame-tabs-trigger) {
  /* Border color around the worksheet tabs. @token --frame-line */
  --_frame-default-line-border-inline-end: #333;
  border-inline-end: 1px solid
    var(--frame-line, var(--_frame-default-line-border-inline-end));
}
</style>
