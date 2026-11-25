<script setup lang="ts">
import {computed, onBeforeUnmount, ref, watch} from 'vue';
import {detectViewerType} from '../services/viewer';

const props = defineProps<{
  /** Original browser file used for a local thumbnail. */
  file: File;
}>();

const kind = computed(
  () => detectViewerType(props.file.name, props.file.type).kind
);
const url = ref('');
const failed = ref(false);
watch(
  () => props.file,
  () => {
    failed.value = false;
    if (url.value) URL.revokeObjectURL(url.value);
    url.value =
      kind.value === 'image' || kind.value === 'video'
        ? URL.createObjectURL(props.file)
        : '';
  },
  {immediate: true}
);
onBeforeUnmount(() => {
  if (url.value) URL.revokeObjectURL(url.value);
});
</script>

<template>
  <img
    v-if="url && !failed && kind === 'image'"
    :key="url"
    :src="url"
    alt=""
    loading="lazy"
    @error="failed = true"
  />
  <video
    v-else-if="url && !failed && kind === 'video'"
    :key="url"
    :src="url + '#t=0.1'"
    preload="metadata"
    muted
    playsinline
    aria-hidden="true"
    @error="failed = true"
  />
  <slot v-else />
</template>

<style scoped lang="scss">
img,
video {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
