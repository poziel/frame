<script setup lang="ts">
import {onBeforeUnmount, useId} from 'vue';
import {useFrame} from '@frame/core';
import {createAIChatView} from '@frame/core/modules/chat';
import AIChatPlayground from './AIChatPlayground.vue';
import type {ChatPlayground} from './chatPlayground';

const props = defineProps<{session: ChatPlayground}>();
const frame = useFrame(),
  id = `docs-chat-playground-${useId()}`;
const registration = frame.panels.register({
  id: `${id}.panel`,
  label: 'AI chat',
  placement: {edge: 'right'},
});
const panel = registration.controller;
const remove = panel.registerItem(
  createAIChatView({id, chat: props.session.chat, label: 'AI chat'})
);
panel.open(id);
onBeforeUnmount(() => {
  remove();
  registration();
});
</script>
<template><AIChatPlayground :session="session" /></template>
