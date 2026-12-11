<script setup lang="ts">
defineProps<{
  /** Text or count shown in the badge. Omit this value to display a dot. */
  value?: string | number;
  /** Centers the badge on the top-end corner, or on the top-end arc of a circular target. */
  overlay?: boolean | 'circle';
}>();
</script>

<template>
  <span
    class="frame-badge"
    :class="{
      'frame-badge-dot': value === undefined,
      'frame-badge-overlay': overlay,
      'frame-badge-overlay-circle': overlay === 'circle',
    }"
    :aria-hidden="value === undefined ? true : undefined"
    >{{ value }}</span
  >
</template>

<style lang="scss" scoped>
.frame-badge {
  display: inline-grid;
  place-items: center;
  min-inline-size: 1.6em;
  min-block-size: 1.6em;
  padding-inline: var(--frame-spacing-small);
  box-sizing: border-box;
  border-radius: 9999px;
  background: var(--frame-text);
  color: var(--frame-canvas);
  /* Small text scale for counts and identifiers. @token --frame-font-size-xs @context */
  font-size: var(--frame-font-size-xs);
  line-height: 1;
}

.frame-badge-dot {
  min-inline-size: 0.85em;
  min-block-size: 0.85em;
  padding: 0;
  background: var(--frame-info);
}

.frame-badge-overlay {
  position: absolute;
  inset-block-start: 0;
  inset-inline-end: 0;
  translate: 50% -50%;
  pointer-events: none;
}

.frame-badge-overlay:dir(rtl) {
  translate: -50% -50%;
}

.frame-badge-overlay-circle {
  /* Intersect a 45-degree diagonal with the edge of a circular target. */
  inset-block-start: calc(50% * (1 - cos(45deg)));
  inset-inline-end: calc(50% * (1 - cos(45deg)));
}
</style>
