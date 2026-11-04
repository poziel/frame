<script setup lang="ts">
import {onBeforeUnmount, useId} from 'vue';
import {FrameButton, useFrame} from '@frame/core';
import {createTerminal, createTerminalView} from '@frame/core/modules/terminal';
import {createDemoTerminalBackend} from './terminalDemo';

const frame = useFrame();
const id = `docs-terminal-${useId()}`;
let terminal: ReturnType<typeof createTerminal> | undefined;
let removeItem: (() => void) | undefined;
let removePanel: (() => void) | undefined;

/** Creates the simulated terminal on demand and reopens its retained sessions. */
function openTerminal(): void {
  if (!terminal) {
    terminal = createTerminal({backend: createDemoTerminalBackend()});
    const registration = frame.panels.register({
      id: `${id}.panel`,
      label: 'Terminal demo',
      placement: {edge: 'bottom'},
    });
    removePanel = registration;
    removeItem = registration.controller.registerItem(
      createTerminalView({id, frame, terminal, label: 'Browser terminal'})
    );
  }
  frame.panels.getItemPanel(id)?.open(id);
}

onBeforeUnmount(() => {
  removeItem?.();
  removePanel?.();
  void terminal?.dispose();
});
</script>
<template>
  <div
    ><p
      >The terminal uses an application-supplied backend; this Docs example uses
      a simulated backend. Sessions stay alive when you hide this view. Use the
      profile arrow to choose an installed shell, or split the active session
      side by side. Drag pane and sidebar dividers to resize them. The options
      menu switches between sidebar and top tabs; both hide automatically with
      one terminal.</p
    ><FrameButton variant="secondary" icon="terminal" @click="openTerminal"
      >Open terminal view</FrameButton
    ><p
      >Copy selection: Ctrl+Shift+C. Paste: Ctrl+Shift+V or Ctrl+V. Ctrl+C
      interrupts the shell. Find: Ctrl+F. Ctrl+click opens HTTP links.</p
    ></div
  >
</template>
