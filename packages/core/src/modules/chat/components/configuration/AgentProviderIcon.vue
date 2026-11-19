<script setup lang="ts">
import {FrameIcon} from '../../../../index';
import type {AgentProvider} from '../../types/agentTypes';

defineProps<{
  /** Provider whose mark appears beside its name. */
  provider: AgentProvider;
}>();

const icons = {
  codex: 'openai',
  claude: 'claude',
  copilot: 'copilot',
} as const;
</script>

<template>
  <span class="agent-provider-icon" aria-hidden="true">
    <svg
      v-if="provider === 'opencode'"
      width="11"
      height="14"
      viewBox="0 0 240 300"
      fill="currentColor"
      aria-hidden="true"
    >
      <path d="M180 240H60V120H180V240Z" opacity=".28" />
      <path d="M180 60H60V240H180V60ZM240 300H0V0H240V300Z" />
    </svg>
    <svg
      v-else-if="provider === 'gemini'"
      width="15"
      height="15"
      viewBox="14 18 152 144"
      fill="currentColor"
    >
      <path
        d="M144.248 149.062C151.748 154.688 162.998 150.938 152.685 140.625C121.748 110.625 128.31 28.125 89.8727 28.125C51.4352 28.125 57.9977 110.625 27.0602 140.625C15.8102 151.875 27.9977 154.688 35.4977 149.062C64.5602 129.375 62.6852 94.6875 89.8727 94.6875C117.06 94.6875 115.185 129.375 144.248 149.062Z"
      />
    </svg>
    <FrameIcon v-else :name="icons[provider]" :size="14" />
  </span>
</template>

<style scoped lang="scss">
.agent-provider-icon {
  display: inline-grid;
  place-items: center;
  inline-size: 16px;
  block-size: 16px;
  flex: none;
}
</style>
