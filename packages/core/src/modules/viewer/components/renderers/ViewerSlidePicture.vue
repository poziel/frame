<script setup lang="ts">
import {ref, watch} from 'vue';

const props = defineProps<{picture: Blob}>();
const url = ref('');
watch(
  () => props.picture,
  (picture, _, cleanup) => {
    const source = URL.createObjectURL(picture);
    url.value = source;
    cleanup(() => URL.revokeObjectURL(source));
  },
  {immediate: true}
);
</script>

<template>
  <img :src="url" alt="" draggable="false" />
</template>

<style scoped lang="scss">
img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: fill;
}
</style>
