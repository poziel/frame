<script setup lang="ts">
import {computed, defineAsyncComponent, nextTick, ref} from 'vue';
import {FrameIcon} from '../../../index';
import FileThumbnail from '../../viewer/components/FileThumbnail.vue';
import type {ChatAttachment} from '../types/chatTypes';

const UniversalViewer = defineAsyncComponent(
  () => import('../../viewer/components/UniversalViewer.vue')
);
const props = defineProps<{
  /** Selected or sent file, folder, or context reference. */
  attachment: ChatAttachment;
  /** Shows the remove action for a draft attachment. */
  removable?: boolean;
  /** Disables the draft remove action while submitting. */
  disabled?: boolean;
}>();
const emit = defineEmits<{
  /** Removes the attachment from its draft. */
  remove: [];
}>();
const open = ref(false);
const preview = ref<HTMLButtonElement>();
const file = computed(() =>
  props.attachment.kind === 'file' ? props.attachment.files?.[0] : undefined
);
const format = computed(() => {
  const name = props.attachment.name;
  if (props.attachment.kind !== 'file') return props.attachment.kind;
  return name.lastIndexOf('.') > 0
    ? name.slice(name.lastIndexOf('.') + 1)
    : 'File';
});
</script>

<template>
  <div class="frame-chat-attachment-tile">
    <button
      v-if="file"
      ref="preview"
      class="frame-chat-attachment-preview"
      type="button"
      :aria-label="`Open ${attachment.name}`"
      :title="attachment.name"
      @click="open = true"
    >
      <FileThumbnail :file="file">
        <span class="frame-chat-attachment-details">
          <span class="frame-chat-attachment-format">{{ format }}</span>
          <span>{{ attachment.name }}</span>
        </span>
      </FileThumbnail>
    </button>
    <span v-else class="frame-chat-attachment-details" :title="attachment.name">
      <span class="frame-chat-attachment-format">{{ format }}</span>
      <span>{{ attachment.name }}</span>
    </span>
    <button
      v-if="removable"
      class="frame-chat-attachment-remove"
      type="button"
      :aria-label="`Remove ${attachment.name}`"
      :disabled="disabled"
      @click="emit('remove')"
    >
      <FrameIcon name="close" :size="12" aria-hidden="true" />
    </button>
    <UniversalViewer
      v-if="open && file"
      :open="open"
      :file="{source: file}"
      @update:open="
        (value) => {
          open = value;
          if (!value) nextTick(() => preview?.focus());
        }
      "
    />
  </div>
</template>

<style scoped lang="scss">
.frame-chat-attachment-tile {
  position: relative;
  width: 6rem;
  aspect-ratio: 1;
  min-width: 0;
  border-radius: var(--frame-radius-large);
  background: var(--frame-surface);
  color: var(--frame-text);
  box-shadow: inset 0 0 0 1px var(--frame-line);
}

.frame-chat-attachment-preview {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  border-radius: inherit;
  overflow: hidden;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.frame-chat-attachment-preview:focus-visible {
  outline: 2px solid var(--frame-accent);
}

.frame-chat-attachment-details {
  display: flex;
  height: 100%;
  flex-direction: column;
  justify-content: space-between;
  gap: var(--frame-gap);
  padding: var(--frame-gap);
  overflow: hidden;
  overflow-wrap: anywhere;
}

.frame-chat-attachment-format {
  margin-inline-end: 20px;
  overflow: hidden;
  color: var(--frame-muted);
  text-overflow: ellipsis;
  text-transform: uppercase;
  white-space: nowrap;
}

.frame-chat-attachment-remove {
  position: absolute;
  inset-block-start: 3px;
  inset-inline-end: 3px;
  display: grid;
  place-items: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 1px solid var(--frame-line);
  border-radius: 50%;
  background: var(--frame-surface);
  color: var(--frame-text);
  cursor: pointer;
}

.frame-chat-attachment-remove:focus-visible {
  outline: 2px solid var(--frame-accent);
}

.frame-chat-attachment-remove:disabled {
  cursor: default;
}

@media (hover: hover) {
  .frame-chat-attachment-tile:not(:hover, :focus-within)
    .frame-chat-attachment-remove {
    opacity: 0;
    pointer-events: none;
  }
}
</style>
