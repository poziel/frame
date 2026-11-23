<script setup lang="ts">
import {computed, nextTick, onMounted, ref, watch} from 'vue';
import {
  ComboboxRoot,
  ComboboxInput,
  ComboboxContent,
  ComboboxItem,
  ListboxRoot,
  ListboxContent,
  ListboxItem,
} from 'reka-ui';
import type {QuickMenuItem, QuickMenuAction} from './quickPick';
import QuickMenuActionButton from './QuickMenuAction.vue';
import FrameTextField from '../forms/FrameTextField.vue';
import QuickPickText from './QuickPickText.vue';
import FrameIcon from '../data-display/FrameIcon.vue';
import QuickOverlay from './QuickOverlay.vue';
import QuickSurfaceHeader from './QuickSurfaceHeader.vue';

const props = withDefaults(
  defineProps<{
    /** Available quick-pick entries; disabled, heading, and separator rows cannot be accepted. */
    items: readonly QuickMenuItem[];
    /** Visible heading and accessible name for this presentation. */
    title: string;
    /** Renders in normal content flow without a dialog, portal, or automatic focus. */
    inline?: boolean;
    /** Prompt shown when the input is empty. */
    placeholder?: string;
    /** Preferred quick-input placement at the top or center of the owning shell. */
    position?: 'top' | 'center';
    /** Preferred viewport CSS-pixel center, clamped within the owning overlay bounds. */
    horizontalCenter?: number;
    /** Quick-pick mode used to select the command operator and category behavior. */
    mode?: 'application' | 'frame' | 'pick';
    /** Explicit active command-prefix category, overriding the mode-derived operator. */
    category?: string;
    /** Enables filtering by the typed query unless explicitly false. */
    searchable?: boolean;
    /** Initial input query for this picker presentation. */
    initialQuery?: string;
    /** Initial highlighted entry ID, repaired when unavailable in the filtered results. */
    initialSelectedId?: string;
    /** Navigates nested item collections locally; leaves still emit accept. */
    navigate?: boolean;
    /** Independent title-row actions, such as resetting the current feature. */
    headerActions?: readonly QuickMenuAction[];
    /** Available command-prefix categories; defaults to the Frame commands category. */
    categories?: readonly import('../../framework/commands/commandPrefixes').CommandPrefix[];
  }>(),
  {placeholder: 'Type to search…'}
);
const emit = defineEmits<{
  /** Requests dismissal of this presentation without disposing its owning controller. */
  close: [];
  /** Reports acceptance of an available quick-pick entry ID. */
  accept: [id: string, path: readonly string[]];
  /** Reports a command-prefix category change requested by input. */
  mode: [mode: string];
  /** Reports the current query and highlighted entry for host restoration. */
  state: [state: {query: string; selectedId: string}];
}>();
const operator = computed(
  () => props.category ?? (props.mode === 'frame' ? '>' : '')
);
const categories = computed(
  () => props.categories ?? [{prefix: '>', label: 'Frame commands'}]
);
const input = ref<InstanceType<typeof FrameTextField>>();
const combo = ref<{highlightItem: (value: string) => void}>();
const query = ref(props.initialQuery ?? '');
const selectedId = ref(props.initialSelectedId ?? '');
const path = ref<string[]>([]);
const location = computed(() => {
  let items = props.items;
  let title = props.title;
  let placeholder = props.placeholder;
  let searchable = props.searchable;
  let disabled = false;
  let depth = 0;
  for (const id of path.value) {
    const item = items.find((entry) => entry.id === id);
    if (!item?.items) break;
    disabled ||= item.disabled === true;
    title = item.submenuPresentation?.title ?? item.label;
    placeholder = item.submenuPresentation?.placeholder ?? 'Type to filter…';
    searchable = item.searchable ?? searchable;
    items = item.items;
    depth++;
  }
  return {items, title, placeholder, searchable, disabled, depth};
});
const searchEnabled = computed(() => location.value.searchable !== false);
const list = ref<{$el: HTMLElement}>();
let restoring = false;
watch(
  () => location.value.depth,
  (depth) => {
    if (depth < path.value.length) {
      path.value.splice(depth);
      parentPositions.splice(depth);
    }
  },
  {flush: 'sync'}
);
function back(): void {
  path.value.pop();
  const parent = parentPositions.pop();
  query.value = parent?.query ?? '';
  selectedId.value = parent?.selectedId ?? '';
  void restoreHighlight();
}
const parentPositions: {query: string; selectedId: string}[] = [];
watch([query, selectedId], () =>
  emit('state', {query: query.value, selectedId: selectedId.value})
);
const results = computed(() => {
  const text = !searchEnabled.value ? '' : query.value.trim().toLowerCase();
  return location.value.items
    .filter((item) => item.available?.() !== false)
    .filter((item) =>
      `${item.label} ${item.detail ?? ''} ${item.description ?? ''}`
        .toLowerCase()
        .includes(text)
    )
    .map((item) =>
      location.value.disabled ? {...item, disabled: true} : item
    );
});
const enabledResults = computed(() =>
  results.value.filter(
    (item) =>
      !item.disabled && item.type !== 'separator' && item.type !== 'heading'
  )
);
/** Keeps the visible highlight and Reka's active descendant on the same row. */
function syncHighlight(): void {
  if (!enabledResults.value.some((item) => item.id === selectedId.value))
    selectedId.value = enabledResults.value[0]?.id ?? '';
  if (selectedId.value) combo.value?.highlightItem(selectedId.value);
}
watch(enabledResults, syncHighlight, {flush: 'post'});
onMounted(() => {
  if (!props.inline) void restoreHighlight();
});

/** Reka can emit entry focus while swapping the parent and child collections. */
async function restoreHighlight(): Promise<void> {
  restoring = true;
  await nextTick();
  if (searchEnabled.value) input.value?.focus();
  else list.value?.$el?.focus({preventScroll: true});
  syncHighlight();
  await nextTick();
  syncHighlight();
  restoring = false;
}

function recordHighlight(value: unknown): void {
  if (
    !restoring &&
    typeof value === 'string' &&
    enabledResults.value.some((item) => item.id === value)
  )
    selectedId.value = value;
}
function accept(value: unknown) {
  if (location.value.disabled) return;
  const id = String(value);
  const item = location.value.items.find((entry) => entry.id === id);
  if (props.navigate && item?.items && !item.disabled) {
    parentPositions.push({query: query.value, selectedId: id});
    path.value.push(id);
    query.value = '';
    selectedId.value = item.items.find((child) => child.selected)?.id ?? '';
    void restoreHighlight();
    return;
  }
  if (
    location.value.items.some(
      (item) =>
        item.id === id &&
        !item.disabled &&
        item.type !== 'separator' &&
        item.type !== 'heading'
    )
  )
    emit('accept', id, [...path.value]);
}
function escape(event: KeyboardEvent) {
  if (event.isComposing) return;
  event.preventDefault();
  event.stopPropagation();
  emit('close');
}
watch(query, (value) => {
  if (props.mode === 'pick' || operator.value || path.value.length) return;
  const category = categories.value.find(
    (item) =>
      value.startsWith(item.prefix) &&
      /^\s/.test(value.slice(item.prefix.length))
  );
  if (category) {
    query.value = value.slice(category.prefix.length).trimStart();
    emit('mode', category.prefix === '>' ? 'frame' : category.prefix);
  }
});
function compositionKey(event: KeyboardEvent) {
  if (event.isComposing) {
    if (['Enter', 'Escape'].includes(event.key)) event.stopPropagation();
    return;
  }
  const targetElement = event.target;
  if (
    targetElement instanceof Element &&
    targetElement.closest('textarea, select, [contenteditable], input') &&
    targetElement !== input.value?.element
  )
    return;
  const plain =
    !event.altKey && !event.ctrlKey && !event.metaKey && !event.shiftKey;
  if (plain && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
    const rows = enabledResults.value;
    if (!rows.length) return;
    event.preventDefault();
    event.stopPropagation();
    const index = rows.findIndex((item) => item.id === selectedId.value);
    const next =
      event.key === 'ArrowDown'
        ? (index + 1) % rows.length
        : index < 0
          ? rows.length - 1
          : (index - 1 + rows.length) % rows.length;
    selectedId.value = rows[next]!.id;
    if (searchEnabled.value) input.value?.focus();
    syncHighlight();
    return;
  }
  const target = event.target as HTMLInputElement;
  const atStart =
    !searchEnabled.value ||
    (target.selectionStart === 0 && target.selectionEnd === 0);
  const atEnd =
    !searchEnabled.value ||
    (target.selectionStart === query.value.length &&
      target.selectionEnd === query.value.length);
  if (
    props.navigate &&
    !event.altKey &&
    !event.ctrlKey &&
    !event.metaKey &&
    !event.shiftKey
  ) {
    const enter =
      event.key === 'ArrowRight' &&
      atEnd &&
      enabledResults.value.some(
        (item) => item.id === selectedId.value && item.items
      );
    const leave =
      path.value.length &&
      atStart &&
      (event.key === 'ArrowLeft' ||
        (event.key === 'Backspace' && !query.value));
    if (enter || leave) {
      event.preventDefault();
      event.stopPropagation();
      if (enter) accept(selectedId.value);
      else back();
      return;
    }
  }
  const category = categories.value.find((item) => item.prefix === query.value);
  if (
    props.mode !== 'pick' &&
    !path.value.length &&
    !operator.value &&
    category &&
    ['Tab', ' '].includes(event.key)
  ) {
    event.preventDefault();
    event.stopPropagation();
    query.value = '';
    emit('mode', category.prefix === '>' ? 'frame' : category.prefix);
  } else if (
    props.mode !== 'pick' &&
    !path.value.length &&
    operator.value &&
    event.key === 'Backspace' &&
    target.selectionStart === 0 &&
    target.selectionEnd === 0
  ) {
    event.preventDefault();
    event.stopPropagation();
    emit('mode', 'application');
  }
}
/** Keeps keyboard navigation available after clicking a row, title, or padding. */
function focusOnClick(event: MouseEvent): void {
  if (
    event.button !== 0 ||
    !(event.target instanceof Element) ||
    event.target.closest(
      'button, input, textarea, select, a[href], [contenteditable]'
    )
  )
    return;
  event.preventDefault();
  const clicked = event.target.closest('[data-quick-menu-item]');
  if (clicked && clicked.getAttribute('aria-disabled') !== 'true') {
    selectedId.value = clicked.getAttribute('data-quick-menu-item') ?? '';
  }
  if (searchEnabled.value) input.value?.focus();
  else if (!selectedId.value) list.value?.$el?.focus({preventScroll: true});
  syncHighlight();
}
const element = computed(() => input.value?.element);
defineExpose({
  /** Search input element, when mounted, for host focus integration. */
  element,
  /** Focuses the active input or terminal surface without creating or disposing its owning controller. */
  focus: () => input.value?.focus(),
});
defineSlots<{
  /** Replaces one result row's content while retaining picker selection and accessibility behavior. */ item?(
    props: {
    item: QuickMenuItem;
    active: boolean;
  }
  ): unknown;
}>();
</script>
<template>
  <QuickOverlay
    :inline="inline"
    :title="location.title"
    :position="position"
    :horizontal-center="horizontalCenter"
    :panel="!searchEnabled"
    @keydown.capture="compositionKey"
    @mousedown="focusOnClick"
    @close="emit('close')"
  >
    <template v-if="!searchEnabled || (navigate && path.length > 0)" #header>
      <QuickSurfaceHeader
        :title="location.title"
        :back="navigate && path.length > 0"
        @back="back"
        @close="emit('close')"
        ><QuickMenuActionButton
          v-for="action in headerActions"
          :key="action.id"
          :action="action"
      /></QuickSurfaceHeader>
    </template>
    <component
      :is="searchEnabled ? ComboboxRoot : ListboxRoot"
      ref="combo"
      as-child
      :open="true"
      :ignore-filter="true"
      :loop="true"
      :highlight-on-hover="true"
      :reset-search-term-on-select="false"
      :model-value="null"
      @update:model-value="accept"
      @highlight="recordHighlight($event?.value)"
    >
      <div
        class="quick-input-content"
        style="
          display: flex;
          flex-direction: column;
          min-height: 0;
          flex: 1 1 auto;
        "
      >
        <div v-if="searchEnabled" class="palette-input">
          <span
            v-if="mode !== 'pick' && operator && !path.length"
            class="quick-input-operator"
            :aria-label="`${title} operator`"
            >{{ operator }}</span
          ><ComboboxInput as-child v-model="query"
            ><FrameTextField
              ref="input"
              v-model="query"
              data-quick-autofocus
              :aria-label="location.title"
              :placeholder="location.placeholder"
          /></ComboboxInput>
        </div>
        <component
          ref="list"
          :is="!searchEnabled || inline ? ListboxContent : ComboboxContent"
          :tabindex="!searchEnabled ? 0 : undefined"
          :data-quick-autofocus="!searchEnabled ? '' : undefined"
          class="palette-results"
          :aria-label="location.title"
          @escape-key-down="escape"
        >
          <template v-for="item in results" :key="item.id">
            <div
              v-if="item.separatorBefore"
              role="separator"
              class="quick-menu-separator"
            />
            <div
              v-if="item.type === 'separator' || item.type === 'heading'"
              :role="item.type === 'separator' ? 'separator' : 'presentation'"
              class="picker-heading"
            >
              {{ item.label }}
            </div>
            <component
              :is="searchEnabled ? ComboboxItem : ListboxItem"
              v-else
              :value="item.id"
              :data-quick-menu-item="item.id"
              :text-value="item.label"
              :disabled="item.disabled"
              :aria-disabled="item.disabled || undefined"
              class="command-result"
              :class="{active: selectedId === item.id, disabled: item.disabled}"
              @mousedown.prevent
            >
              <slot name="item" :item="item" :active="selectedId === item.id">
                <span
                  v-if="item.icon"
                  class="quick-input-icon"
                  aria-hidden="true"
                >
                  <FrameIcon
                    v-if="typeof item.icon === 'string'"
                    :name="item.icon"
                    :size="14"
                  /><component v-else-if="item.icon" :is="item.icon" />
                </span>
                <span class="quick-menu-label-area"
                  ><span class="command-label"
                    ><QuickPickText :text="item.label" :query="query" /></span
                  ><span
                    v-if="item.selected"
                    class="quick-menu-selected"
                    aria-label="Selected"
                    >✓</span
                  ><small v-if="item.detail"
                    ><QuickPickText :text="item.detail" :query="query" /></small
                  ><small v-if="item.description">{{
                    item.description
                  }}</small></span
                >
                <span
                  v-if="
                    item.actions?.length ||
                    item.shortcut ||
                    item.sectionLabel ||
                    item.items
                  "
                  class="quick-menu-trailing"
                >
                  <QuickMenuActionButton
                    v-for="action in item.actions"
                    :key="action.id"
                    :action="action"
                    :disabled="item.disabled"
                  />
                  <kbd v-if="item.shortcut">{{ item.shortcut }}</kbd>
                  <small v-if="item.sectionLabel" class="picker-section">{{
                    item.sectionLabel
                  }}</small>
                  <FrameIcon
                    v-if="item.items"
                    name="chevron-right"
                    :size="14"
                    aria-hidden="true"
                  />
                </span>
              </slot>
            </component>
          </template>
          <p v-if="!results.length" class="no-results" role="status">
            {{
              !searchEnabled ? 'No available choices.' : 'No matching actions.'
            }}
          </p>
        </component>
      </div>
    </component>
  </QuickOverlay>
</template>

<style lang="scss" scoped>
.picker-heading {
  /* border used by border in .picker-heading. @token --frame-border @context */
  /* text muted used by padding in .picker-heading. @token --frame-text-muted @context */
  padding: 6px 12px;
  border-top: 1px solid var(--frame-border);
  color: var(--frame-text-muted);
}
.picker-section {
  margin-left: auto;
}
.quick-menu-label-area {
  display: flex;
  align-items: baseline;
  // Ellipsis clips the label box, so leave room for glyph descenders.
  line-height: 1.35;
  /* Spacing between the label, selection and supporting text. @token --frame-spacing-unit @context */
  gap: var(--frame-spacing-unit);
  min-width: 0;
  flex: 1;
}
.quick-menu-label-area > .command-label {
  min-width: 0;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  flex-shrink: 1;
}
.quick-menu-selected {
  flex-shrink: 0;
}
.quick-menu-trailing {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  /* Spacing between independent trailing metadata and controls. @token --frame-spacing-unit @context */
  gap: calc(var(--frame-spacing-unit) * 1.5);
  min-width: 0;
  max-width: 55%;
  flex: 0 1 auto;
  margin-left: auto;
  white-space: nowrap;
}
.quick-menu-trailing > .picker-section {
  flex: 0 1 auto;
  margin-left: 0;
}
.command-result:is(:hover, .active, :focus-within)
  :deep(.quick-menu-action-active) {
  opacity: 1;
}
.quick-menu-separator {
  /* Separation around a group boundary. @token --frame-spacing-unit @context */
  margin: calc(var(--frame-spacing-unit) * 1.25) 0;
  /* Structural divider between choice groups. @token --frame-line @context */
  border-top: 1px solid var(--frame-line);
}
.palette-input {
  display: flex;
  align-items: center;
  /* Space between children for .palette-input. @token --frame-spacing-unit */
  --_frame-default-spacing-unit-fb33760b58: 4px;
  gap: var(--frame-spacing-unit, var(--_frame-default-spacing-unit-fb33760b58));
}
.quick-input-operator {
  /* Primary foreground for readable text and icons across shell and application content. @token --frame-text @context */
  color: var(--frame-text);
  /* Background for .quick-input-operator. @token --frame-input-bg */
  --_frame-default-input-bg-b13a1ddb7f: var(--frame-overlay-background);
  background: var(--frame-input-bg, var(--_frame-default-input-bg-b13a1ddb7f));
  /* Corner radius for .quick-input-operator. @token --frame-radius-small */
  --_frame-default-radius-small-a00d8c947a: 3px;
  border-radius: var(
    --frame-radius-small,
    var(--_frame-default-radius-small-a00d8c947a)
  );
  padding: 2px 8px;
  /* Monospace font family for code, terminal text, and fixed-width content. @token --frame-font-mono @context */
  font-family: var(--frame-font-mono);
}
.palette-input :deep(input) {
  min-width: 0;
  flex: 1;
}
</style>

<style lang="scss">
.palette-input {
  flex-shrink: 0;
  /* Bottom internal spacing for .palette-input. @token --frame-palette-input-padding-bottom */
  --_frame-default-palette-input-padding-bottom-bbd520cfb4: 5px;
  padding-bottom: var(
    --frame-palette-input-padding-bottom,
    var(--_frame-default-palette-input-padding-bottom-bbd520cfb4)
  );
}

.palette-results {
  overflow: auto;
  /* Minimum height for .palette-results. @token --frame-palette-results-min-height */
  --_frame-default-palette-results-min-height-08300150f8: 0;
  min-height: var(
    --frame-palette-results-min-height,
    var(--_frame-default-palette-results-min-height-08300150f8)
  );
}

.command-result {
  display: flex;
  align-items: center;
  /* Space between children for .command-result. @token --frame-command-result-gap */
  --_frame-default-command-result-gap-120997ed78: 10px;
  gap: var(
    --frame-command-result-gap,
    var(--_frame-default-command-result-gap-120997ed78)
  );
  /* Minimum height for .command-result. @token --frame-command-result-min-height */
  --_frame-default-command-result-min-height-b94eac5173: calc(
    23px * var(--_frame-density-factor, 1)
  );
  min-height: var(
    --frame-command-result-min-height,
    var(--_frame-default-command-result-min-height-b94eac5173)
  );
  /* Internal spacing for .command-result. @token --frame-command-result-padding */
  --_frame-default-command-result-padding-b0caa94d91: 2px 7px;
  padding: var(
    --frame-command-result-padding,
    var(--_frame-default-command-result-padding-b0caa94d91)
  );
  /* Corner radius for .command-result. @token --frame-command-result-border-radius */
  --_frame-default-command-result-border-radius-29508278b3: var(
    --frame-radius-medium
  );
  /* Medium shared corner radius used by ordinary controls. @token --frame-radius-medium @context */
  border-radius: var(
    --frame-command-result-border-radius,
    var(--_frame-default-command-result-border-radius-29508278b3)
  );
  cursor: pointer;
  /* Text size for .command-result. @token --frame-command-result-font-size */
  --_frame-default-command-result-font-size-9a4ee7cad9: 12px;
  font-size: var(
    --frame-command-result-font-size,
    var(--_frame-default-command-result-font-size-9a4ee7cad9)
  );
}

.command-result.active {
  /* Background for .command-result.active. @token --frame-command-result-active-background */
  --_frame-default-command-result-active-background-845017fde3: #344b57;
  background: var(
    --frame-command-result-active-background,
    var(--_frame-default-command-result-active-background-845017fde3)
  );
  /* Foreground for .command-result.active. @token --frame-command-result-active-color */
  --_frame-default-command-result-active-color-8a1b3705a7: #f0f4f6;
  color: var(
    --frame-command-result-active-color,
    var(--_frame-default-command-result-active-color-8a1b3705a7)
  );
}

.command-label {
  flex-shrink: 0;
}

.command-result small {
  flex: 1;
  /* Minimum width for .command-result small. @token --frame-command-result-small-min-width */
  --_frame-default-command-result-small-min-width-9417cc934a: 0;
  min-width: var(
    --frame-command-result-small-min-width,
    var(--_frame-default-command-result-small-min-width-9417cc934a)
  );
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  /* Text size for .command-result small. @token --frame-command-result-small-font-size */
  --_frame-default-command-result-small-font-size-6070e35c6d: 10px;
  font-size: var(
    --frame-command-result-small-font-size,
    var(--_frame-default-command-result-small-font-size-6070e35c6d)
  );
  /* Foreground for .command-result small. @token --frame-command-result-small-color */
  --_frame-default-command-result-small-color-955ccfffdd: #8f9ba1;
  color: var(
    --frame-command-result-small-color,
    var(--_frame-default-command-result-small-color-955ccfffdd)
  );
}

.command-result.active small {
  color: inherit;
}

.command-result kbd {
  margin-left: auto;
  flex-shrink: 0;
  /* Text size for .command-result kbd. @token --frame-command-result-kbd-font-size */
  --_frame-default-command-result-kbd-font-size-f16f478185: 9px;
  font-size: var(
    --frame-command-result-kbd-font-size,
    var(--_frame-default-command-result-kbd-font-size-f16f478185)
  );
  /* Text line height for .command-result kbd. @token --frame-command-result-kbd-line-height */
  --_frame-default-command-result-kbd-line-height-364fdfeb23: 14px;
  line-height: var(
    --frame-command-result-kbd-line-height,
    var(--_frame-default-command-result-kbd-line-height-364fdfeb23)
  );
  /* Background for .command-result kbd. @token --frame-command-result-kbd-background */
  --_frame-default-command-result-kbd-background-aa34306749: #ffffff08;
  background: var(
    --frame-command-result-kbd-background,
    var(--_frame-default-command-result-kbd-background-aa34306749)
  );
  /* Border color for .command-result kbd. @token --frame-command-result-kbd-border-color */
  --_frame-default-command-result-kbd-border-color-93c1506541: #ffffff10;
  border-color: var(
    --frame-command-result-kbd-border-color,
    var(--_frame-default-command-result-kbd-border-color-93c1506541)
  );
}

.command-result.disabled {
  /* Foreground for .command-result.disabled. @token --frame-command-result-disabled-color */
  --_frame-default-command-result-disabled-color-624b752ba4: #68747a;
  color: var(
    --frame-command-result-disabled-color,
    var(--_frame-default-command-result-disabled-color-624b752ba4)
  );
  cursor: default;
}

.no-results {
  /* Foreground for .no-results. @token --frame-no-results-color */
  --_frame-default-no-results-color-bccd5734a7: #99a6ad;
  color: var(
    --frame-no-results-color,
    var(--_frame-default-no-results-color-bccd5734a7)
  );
  /* Text size for .no-results. @token --frame-no-results-font-size */
  --_frame-default-no-results-font-size-da93e2e2a9: 12px;
  font-size: var(
    --frame-no-results-font-size,
    var(--_frame-default-no-results-font-size-da93e2e2a9)
  );
  /* Internal spacing for .no-results. @token --frame-no-results-padding */
  --_frame-default-no-results-padding-258adc9f77: 10px 7px;
  padding: var(
    --frame-no-results-padding,
    var(--_frame-default-no-results-padding-258adc9f77)
  );
}

@media (max-width: 540px) {
  .command-result {
    /* Text size for .command-result. @token --frame-command-result-font-size-2 */
    --_frame-default-command-result-font-size-2-09450167b1: 11px;
    font-size: var(
      --frame-command-result-font-size-2,
      var(--_frame-default-command-result-font-size-2-09450167b1)
    );
  }
  .command-result small:not(.picker-section) {
    display: none;
  }
  .command-label {
    flex: 1;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
}

.quick-input-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  flex: 0 0 16px;
}
.quick-input-trailing {
  margin-left: auto;
}

.quick-input-icon > * {
  width: 16px;
  height: 16px;
}
</style>
