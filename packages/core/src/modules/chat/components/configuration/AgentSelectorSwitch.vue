<script setup lang="ts">
import {FrameSwitch} from '../../../../index';
import type {SettingComponentProps} from '../../../../framework/settings/setting';

defineProps<SettingComponentProps>();
const emit = defineEmits<{'update:modelValue': [value: boolean]}>();
</script>

<template>
  <FrameSwitch
    :id="inputId"
    :aria-label="setting.label"
    :model-value="modelValue === true"
    :disabled="disabled"
    @update:model-value="emit('update:modelValue', $event)"
  />
</template>
