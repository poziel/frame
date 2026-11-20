<script setup lang="ts">
import {ref} from 'vue';
import {
  FrameAvatar,
  FrameDropdownMenu,
  type Frame,
  type FrameGeneralMenuItem,
} from '@frame/core';

const props = defineProps<{frame: Frame}>();
// Pravatar provides CC0 placeholder portraits. Keep an offline copy for the demo.
const portrait = ref('https://i.pravatar.cc/96?img=12');
/** A failed remote request falls back to the bundled example portrait. */
function portraitStatus(status: string): void {
  if (status === 'error')
    portrait.value = `${import.meta.env.BASE_URL}demo/profile-avatar.jpg`;
}
const items: FrameGeneralMenuItem[] = [
  {id: 'profile', label: 'Profile'},
  {id: 'settings', label: 'Settings'},
  {id: 'help', label: 'Help and support'},
  {id: 'sign-out', label: 'Sign out (demo)', separator: true},
];
/** Sample account actions stay inside the documentation host. */
function select(item: FrameGeneralMenuItem): void {
  if (item.id === 'settings') void props.frame.executeCommand('frame.settings');
  else props.frame.record(`Demo user menu: ${item.label}`);
}
</script>

<template>
  <FrameDropdownMenu
    :items="items"
    label="Example user menu"
    :content-props="{side: 'bottom', align: 'end'}"
    @select="select"
  >
    <template #trigger
      ><button
        type="button"
        class="docs-user-trigger"
        aria-label="Open example user menu"
        ><FrameAvatar
          :src="portrait"
          alt="Demo account portrait"
          fallback="DU"
          referrer-policy="no-referrer"
          @loading-status-change="portraitStatus" /></button
    ></template>
    <template #before><p class="docs-user-caption">Demo account</p></template>
  </FrameDropdownMenu>
</template>

<style scoped>
.docs-user-trigger {
  --frame-avatar-size: 28px;
  display: grid;
  place-items: center;
  flex: none;
  padding: 0;
  margin: 2px 0;
  border: 0;
  border-radius: 50%;
  background: transparent;
  cursor: pointer;
}
.docs-user-trigger:focus-visible {
  outline: 2px solid var(--frame-accent);
  outline-offset: 2px;
}
.docs-user-caption {
  margin: 4px 8px;
  color: var(--frame-muted);
}
</style>
