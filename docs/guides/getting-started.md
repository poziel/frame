# Build a small application

Install `@frame/core` and Vue, load Core's stylesheet once, create a Frame instance, and render `FrameShell`. Your application supplies the content components.

```vue
<script setup lang="ts">
import {onBeforeUnmount} from 'vue';
import {createFrame, FrameShell} from '@frame/core';
import '@frame/core/style.css';
import ProjectTree from './ProjectTree.vue';
import EditorCanvas from './EditorCanvas.vue';

const frame = createFrame({layout: {user: {resize: true}}});
const registration = frame.panels.register({
  id: 'project', label: 'Project', placement: {edge: 'left'},
});
const project = registration.controller;
project.registerItem({id: 'project.files', label: 'Files', component: ProjectTree});
project.open('project.files');
frame.setWorkspacePane(frame.workspace.activePane.value, {
  label: 'Editor', component: EditorCanvas,
});
frame.captureLayoutDefaults();
onBeforeUnmount(() => frame.dispose());
</script>

<template>
  <FrameShell :frame="frame" title-text="My application" />
</template>
```

The panel ID stays `project` when it moves. A panel owns selection and selectors; workspace documents have their own pane/tab model. Use `panel.close()` to hide content while preserving its state. Use the callable registration disposer when its owning feature ends.

User layout changes default to locked. This example enables resizing only. Trusted host operations can still construct and move the shell through `frame.placement`, while availability and structural constraints remain enforced. Frame does not persist application data or open backend connections automatically.

Register independent arbitrary content through `frame.surfaces.docks`, and action/link bars through `frame.surfaces.navigationBars`. Read [shell contributions](../shell/README.md), [unified layouts](../shell/unified-layout.md) and [configuration](../configuration/frame-options.md) for the complete ownership model.

Historical `registerSidePanel`, `registerSecondaryTab`, `registerBottomTab`, region-based `registerView`, and fixed sidebar geometry properties do not place content in the current shell. New shell integrations use named panel and surface registries.
