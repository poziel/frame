# Viewer module

Public entry: `@frame/core/modules/viewer`. Existing component, source-contract,
file-name, and type-detection exports remain available. Standalone viewers need
no Frame. Importing this module does not fetch files or start PDF workers.

## Class ownership

| Class                 | File                                 | Responsibility                                                                        |
| --------------------- | ------------------------------------ | ------------------------------------------------------------------------------------- |
| `ViewerController`    | `controllers/viewerController.ts`    | One viewer's reactive content, active request, stale-result checks, and media cleanup |
| `ViewerDocument`      | `services/viewerDocument.ts`         | One bounded load, abort signal, type sniffing, decoded source, and owned object URL   |
| `ViewerPdfController` | `controllers/viewerPdfController.ts` | PDF worker ownership, native page metadata, and document replacement                  |
| `ViewerPdfDocument`   | `services/pdf/viewerPdfDocument.ts`  | One PDF.js loading task, document, and dedicated browser worker                       |

Each class lives in its own file. Properties precede constructors and methods;
TSDoc explains ownership and cleanup for public and private members. The PDF
classes remain behind the lazy renderer import and are internal implementations.

- `components/`: fullscreen dialog and embeddable content presentation, props,
  events, and Vue watchers.
- `components/renderers/`: the lazy PDF surface and its navigation controls.
- `controllers/`: reactive document and PDF presentation lifecycles.
- `services/`: request-owned resources and pure file-detection helpers.
- `services/pdf/`: worker-backed PDF document resources.
- `types/`: portable source contracts and ambient worker declarations.
- `styles/index.scss`: shared viewer presentation.

`services/viewer.ts` keeps its existing type re-exports for internal consumers.
Type detection, file-name resolution, and byte sniffing remain pure functions;
they do not need class wrappers. See the
[shared module structure](../README.md#shared-module-structure).

## Public controller

The components retain their existing props and events and create their own
controllers. The exported controller also supports host-owned custom content
presentations without requiring a Vue component or Frame instance:

```ts
import {ViewerController} from '@frame/core/modules/viewer';

const viewer = new ViewerController({onError: console.error});
await viewer.load({source: new Blob(['Hello']), name: 'notes.txt'});
console.log(viewer.text.value);
viewer.dispose();
```

`load(file, maxBytes?)` replaces the current request and resets source mode.
The default byte limit remains 100 MiB and applies to supplied Blobs, declared
response lengths, and streamed downloads. Host metadata overrides, conservative
binary sniffing, and inert HTML/SVG source rendering retain their behavior.
The host owns filesystem access, credentials, and the original File/Blob/URL.

`dispose()` is idempotent and permanently releases the controller. Components
invoke it on unmount. Media is stopped before revoking the request's object URL;
late request results and errors cannot replace current content. Public load,
error, and disposal callbacks retain their receiver when passed independently.

Images and rendered SVGs open at 100%. Drag to pan and scroll to zoom toward the pointer. PDF, DOCX, and PPTX use a continuous vertical reader with zoom, Fit page, two-page spreads, and bottom page navigation. PDF canvases render near the viewport and release work when the preview closes.

DOCX previews show readable text with approximate pagination. PPTX previews show slide text and supported embedded raster images. XLSX shows worksheets and saved cell values, and CSV offers either a grid or highlighted source. These are read-only previews. Legacy DOC, PPT, and XLS files, advanced Office formatting, and formula calculation are outside the current renderer’s scope.

Markdown opens as a formatted document and can switch to highlighted source.
Raw HTML is shown as text. Images embedded in the document can display in
the preview, and other images show their alternative text.
