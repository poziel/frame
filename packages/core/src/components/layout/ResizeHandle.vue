<script setup lang="ts">
import {onBeforeUnmount, ref} from 'vue';
import {clamp} from '../../framework/layout/layout';
import {PointerDrag} from '../../framework/layout/pointerDrag';

const props = withDefaults(
  defineProps<{
    /** Accessible name for this component and its built-in control or region. */
    label: string;
    /** Resize axis: x changes width and y changes height. */
    axis: 'x' | 'y';
    /** Current resize value reported through the separator accessibility state. */
    value: number;
    /** Minimum allowed resize value. */
    min: number;
    /** Maximum allowed resize value. */
    max: number;
    /** Reverses pointer and keyboard resize direction. */
    reverse?: boolean;
    /** Multiplier converting pointer movement into resize values; defaults to one. */
    scale?: number;
    /** Keyboard arrow increment in resize units; defaults to 10. */
    step?: number;
    /** Whether the resize separator displays its grip decoration. */
    grip?: boolean;
  }>(),
  {scale: 1, step: 10}
);
const emit = defineEmits<{
  /** Reports the current preferred allocation while resizing. */
  change: [value: number];
  /** Requests restoration of the host's preferred allocation. */
  reset: [];
}>();
const element = ref<HTMLElement>();
const dragging = ref(false);
let gesture: PointerDrag | undefined;
function start(event: PointerEvent) {
  if (event.button !== 0) return;
  event.preventDefault();
  element.value?.focus();
  gesture?.cancel();
  const startValue = props.value;
  const startPosition = props.axis === 'x' ? event.clientX : event.clientY;
  let committed = false;
  gesture = new PointerDrag(event, {
    scope: element.value,
    move(point) {
      dragging.value = true;
      const delta = (props.axis === 'x' ? point.x : point.y) - startPosition;
      emit(
        'change',
        clamp(
          startValue + delta * (props.reverse ? -1 : 1) * props.scale,
          props.min,
          props.max
        )
      );
    },
    drop() {
      committed = true;
    },
    end() {
      if (dragging.value && !committed) emit('change', startValue);
      dragging.value = false;
      gesture = undefined;
    },
  });
}
function keydown(event: KeyboardEvent) {
  const keys =
    props.axis === 'x' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
  if (keys.includes(event.key)) {
    event.preventDefault();
    event.stopPropagation();
    const direction = event.key === keys[0] ? -1 : 1;
    emit(
      'change',
      clamp(
        props.value + direction * props.step * (props.reverse ? -1 : 1),
        props.min,
        props.max
      )
    );
  }
  if (event.key === 'Home') {
    event.preventDefault();
    emit('reset');
  }
}
onBeforeUnmount(() => gesture?.cancel());
</script>
<template>
  <div
    ref="element"
    role="separator"
    tabindex="0"
    :aria-label="label"
    :aria-orientation="axis === 'x' ? 'vertical' : 'horizontal'"
    :aria-valuenow="Math.round(value * 100) / 100"
    :aria-valuemin="min"
    :aria-valuemax="max"
    class="resize-handle"
    :class="[
      axis === 'x' ? 'vertical' : 'horizontal',
      {dragging, 'has-grip': grip},
    ]"
    @pointerdown="start"
    @keydown="keydown"
    @dblclick="emit('reset')"
  />
</template>
