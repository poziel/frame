<script setup lang="ts">
import {computed} from 'vue';
import AgentConfigurationFields from './AgentConfigurationFields.vue';
import type {AgentConfiguration} from '../../services/agents/agentConfiguration';

const props = defineProps<{
  /** Owner of the application defaults and provider policy. */
  configuration: AgentConfiguration;
}>();

const selection = computed(() => props.configuration.defaults());
</script>

<template>
  <AgentConfigurationFields
    :configuration="configuration"
    :selection="selection"
    surface="settings"
    @select="(field, value) => configuration.setDefault(field, value)"
  />
</template>
