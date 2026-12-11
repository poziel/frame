<script setup lang="ts">
import {defineComponent, h, ref} from 'vue';
import {createFrame, FrameRoot} from '@frame/core';

const frame = createFrame();
const enabled = ref(true);
const content = ref('**Markdown hint**');
const ExampleButton = defineComponent({
  setup:
    (_, {slots}) =>
    () =>
      h('button', slots.default?.()),
});
</script>

<template>
  <main style="padding: 100px; display: grid; gap: 20px; justify-items: center">
    <p id="existing-description">Existing description</p>
    <button
      v-tooltip="'Plain hint'"
      id="plain"
      aria-describedby="existing-description">
      Hover
    </button>
    <ExampleButton
      v-tooltip.focus.left="'<em>HTML hint</em><img src=x onerror=alert(1)>'"
      id="focus">
      Focus
    </ExampleButton>
    <button
      v-if="enabled"
      v-tooltip.both.bottom="{
        text: content,
        showDelay: 60,
        hideDelay: 60,
        shortcut: 'D',
      }"
      id="both">
      Both
    </button>
    <button id="update" @click="content = 'Updated hint'">Update</button>
    <button id="remove" @click="enabled = false">Remove</button>
  </main>
  <FrameRoot :frame="frame">
    <button
      v-tooltip="{text: 'Themed hint', defaultOpen: true}"
      id="themed"
      style="margin: 50px">
      Themed
    </button>
    <div style="display: grid; justify-items: center; gap: 16px">
      <span id="literal" data-tooltip="Literal hint">Literal</span>
      <input
        id="literal-focus"
        data-tooltip="<em>Literal HTML</em><img src=x onerror=alert(1)>"
        data-tooltip-placement="left"
        data-tooltip-trigger="focus"
        aria-label="Literal HTML example" />
      <button
        id="literal-both"
        data-tooltip="**Literal Markdown**"
        data-tooltip-trigger="both"
        data-tooltip-placement="bottom">
        Both inputs
      </button>
      <button
        id="literal-hover"
        data-tooltip="Hover only"
        data-tooltip-trigger="hover">
        Hover only
      </button>
    </div>
  </FrameRoot>
</template>
