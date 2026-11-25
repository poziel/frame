# Universal File Viewer

Preview local images, SVG, PDF, Office documents, spreadsheets, video, Markdown, code, and plain text inline or fullscreen.

## Features

### Try the file viewer

Choose a local file or a built-in sample, then open it fullscreen. Escape closes the dialog and restores focus. SVG, CSV, and Markdown can switch between preview and highlighted source. PDF, DOCX, and PPTX scroll vertically with page fitting and two-page spreads. XLSX shows saved cell values across worksheets. Office previews are read-only and simplify formatting. Files stay in your browser. PDF pages are visual previews without text selection or search.

<!-- frame:example id="universal-viewer.basic" -->

```vue
import { ref } from 'vue';
import { UniversalViewer, UniversalViewerContent, type ViewerFile } from '@frame/core/modules/viewer';


const open = ref(false);
const file = ref<ViewerFile>(); // Set to { source: selectedFile } from a file input.
// <UniversalViewerContent v-if="file" :file="file" style="height: 400px" />
// <UniversalViewer v-model:open="open" :file="file" />
```

### Render Markdown in an application view

Use `FrameMarkdown` directly for Markdown strings in your own Vue components. It renders in the browser and supports common embedded HTML such as headings, tables, centered paragraphs, and disclosure sections. It sanitizes the output and displays embedded raster images by default. Use `allow-external-images` to opt in to HTTP or HTTPS image URLs and `base-url` to resolve relative URLs against the document location.

```vue
<script setup lang="ts">
import {FrameMarkdown} from '@frame/core';

const markdown = '# Field notes\n\n<p align="center">Ready for review.</p>';
</script>

<template>
  <FrameMarkdown :text="markdown" />
</template>
```

The file viewer loads HTTP and HTTPS images by default and resolves relative image paths against the fetched document URL, including after redirects. In Playground, choose **Add Markdown folder** to open a local Markdown file with its relative image assets. A single local file only supplies the Markdown itself. Hosts can supply `ViewerFile.markdown.baseUrl` or `ViewerFile.markdown.resolveRelativeImage` for files backed by their own storage, and can disable network images with `ViewerFile.markdown.allowExternalImages: false`. Unresolved references display their alt text.

To get the same sanitized HTML as a string, call `renderMarkdown` in the browser. Its options are optional.

```ts
import {renderMarkdown} from '@frame/core';

const html = renderMarkdown('# Field notes', {
  baseUrl: 'https://example.com/docs/README.md',
  allowExternalImages: true,
});
```

## APIs

<!-- frame:generated api="universal-viewer" -->

### UniversalViewer

Source: `packages/core/src/modules/viewer/components/UniversalViewer.vue`

#### Properties

| Name     | Type                                 | Default  | Description                                                    |
| -------- | ------------------------------------ | -------- | -------------------------------------------------------------- |
| `open`   | `boolean`                            | Required | Controlled fullscreen dialog visibility.                       |
| `file`   | `ViewerFile \| undefined`            | Omitted  | Portable document; omission displays the existing empty state. |
| `target` | `string \| HTMLElement \| undefined` | Omitted  | Portal destination; defaults to body.                          |

#### Events

| Name          | Parameters       | Return type | Description                                                         |
| ------------- | ---------------- | ----------- | ------------------------------------------------------------------- |
| `update:open` | `open: boolean`  | `void`      | Close-button and Escape requests forwarded to the controlling host. |
| `error`       | `error: unknown` | `void`      | Active content or renderer failure.                                 |

#### Slots

No declared entries.

#### Exposed API

No declared entries.

### UniversalViewerContent

Source: `packages/core/src/modules/viewer/components/UniversalViewerContent.vue`

#### Properties

| Name       | Type                  | Default  | Description                                              |
| ---------- | --------------------- | -------- | -------------------------------------------------------- |
| `file`     | `ViewerFile`          | Required | Portable source and optional display/type metadata.      |
| `maxBytes` | `number \| undefined` | Omitted  | Applies to fetched and supplied files. Default: 100 MiB. |

#### Events

| Name    | Parameters       | Return type | Description                                                     |
| ------- | ---------------- | ----------- | --------------------------------------------------------------- |
| `error` | `error: unknown` | `void`      | Active load or renderer failure, preserving its original cause. |

#### Slots

No declared entries.

#### Exposed API

No declared entries.

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="universal-viewer" -->

| CSS variable                      | Theme path                      | Default expression                        | Purpose                                                                                           | Context                                                                                             |
| --------------------------------- | ------------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| `--frame-gap`                     | `frame.gap`                     | `6px`                                     | Gap for .frame-viewer-control-row; gap.                                                           | `.frame-viewer-control-row`                                                                         |
| `--frame-surface`                 | `frame.surface`                 | `#181818`                                 | Background for .frame-viewer-control-surface; surface.                                            | `.frame-viewer-control-surface`                                                                     |
| `--frame-line`                    | `frame.line`                    | `#333`                                    | Border for .frame-viewer-control-surface; line.                                                   | `.frame-viewer-control-surface`                                                                     |
| `--frame-control-radius`          | `frame.control.radius`          | `3px`                                     | Border radius for .frame-viewer-control-surface; control radius.                                  | `.frame-viewer-control-surface`                                                                     |
| `--frame-control-padding-y`       | `frame.control.padding.y`       | `5px`                                     | _frame default control padding x a7f84e125c for .frame-viewer-control-surface; control padding y. | `.frame-viewer-control-surface`                                                                     |
| `--frame-control-padding-x`       | `frame.control.padding.x`       | `10px`                                    | Padding for .frame-viewer-control-surface; control padding x.                                     | `.frame-viewer-control-surface`                                                                     |
| `--frame-text`                    | `frame.text`                    | No declared default; supplied by context. | Color for .frame-viewer-control-surface; text.                                                    | `.frame-viewer-control-surface`                                                                     |
| `--frame-accent`                  | `frame.accent`                  | No declared default; supplied by context. | Outline for .frame-viewer-button:focus-visible, .frame-viewer-content :focus-visible; accent.     | `.frame-viewer-button:focus-visible, .frame-viewer-content :focus-visible`                          |
| `--frame-overlay-backdrop-filter` | `frame.overlay.backdrop.filter` | No declared default; supplied by context. | Blur and saturation treatment behind shared translucent floating surfaces.                        | `.frame-overlay-surface`                                                                            |
| `--frame-viewer-z-index`          | `frame.viewer.z.index`          | `1000`                                    | Z index for .frame-viewer-backdrop; viewer z index.                                               | `.frame-viewer-backdrop`                                                                            |
| `--frame-viewer-backdrop`         | `frame.viewer.backdrop`         | `rgb(0 0 0 / 80%)`                        | Background for .frame-viewer-backdrop; viewer backdrop.                                           | `.frame-viewer-backdrop`                                                                            |
| `--frame-viewer-blur`             | `frame.viewer.blur`             | `10px`                                    | Backdrop filter for .frame-viewer-backdrop; viewer blur.                                          | `.frame-viewer-backdrop`                                                                            |
| `--frame-viewer-z-index`          | `frame.viewer.z.index`          | `1000`                                    | Z index for .frame-viewer-dialog; viewer z index.                                                 | `.frame-viewer-dialog`                                                                              |
| `--frame-content-padding`         | `frame.content.padding`         | `12px`                                    | Padding for .frame-viewer-dialog; content padding.                                                | `.frame-viewer-dialog`                                                                              |
| `--frame-font-size-body`          | `frame.font.size.body`          | `12px`                                    | _frame default font body 84e892f96e for .frame-viewer-dialog; font size body.                     | `.frame-viewer-dialog`                                                                              |
| `--frame-font-body`               | `frame.font.body`               | `sans-serif`                              | Font for .frame-viewer-dialog; font body.                                                         | `.frame-viewer-dialog`                                                                              |
| `--frame-text`                    | `frame.text`                    | No declared default; supplied by context. | Color for .frame-viewer-dialog; text.                                                             | `.frame-viewer-dialog`                                                                              |
| `--frame-gap`                     | `frame.gap`                     | `6px`                                     | Margin bottom for .frame-viewer-header; gap.                                                      | `.frame-viewer-header`                                                                              |
| `--frame-gap`                     | `frame.gap`                     | `6px`                                     | Spacing between floating viewer controls.                                                         | `.frame-viewer-actions`                                                                             |
| `--frame-overlay-background`      | `frame.overlay.background`      | `rgb(     31 31 31 / 83%   )`             | Translucent fill behind floating viewer labels and controls.                                      | `.frame-viewer-dialog .frame-viewer-header .frame-viewer-control-surface`                           |
| `--frame-overlay-surface`         | `frame.overlay.surface`         | `#1f1f1f`                                 | Opaque color mixed into the hovered viewer control.                                               | `.frame-viewer-dialog .frame-viewer-header .frame-viewer-button:enabled:is(:hover, :focus-visible)` |
| `--frame-chat-image-max-height`   | `frame.chat.image.max.height`   | `320px`                                   | Max height for .frame-chat-artifact-dialog .frame-viewer-image; chat image max height.            | `.frame-chat-artifact-dialog .frame-viewer-image`                                                   |
| `--frame-gap`                     | `frame.gap`                     | `6px`                                     | Gap for .frame-viewer-content; gap.                                                               | `.frame-viewer-content`                                                                             |
| `--frame-text`                    | `frame.text`                    | No declared default; supplied by context. | Color for .frame-viewer-content; text.                                                            | `.frame-viewer-content`                                                                             |
| `--frame-content-padding`         | `frame.content.padding`         | `12px`                                    | Padding for .frame-viewer-text; content padding.                                                  | `.frame-viewer-text`                                                                                |
| `--frame-font-mono`               | `frame.font.mono`               | `monospace`                               | Font family for .frame-viewer-text; font mono.                                                    | `.frame-viewer-text`                                                                                |
| `--frame-canvas`                  | `frame.canvas`                  | `#101112`                                 | Background for .frame-viewer-text; canvas.                                                        | `.frame-viewer-text`                                                                                |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
