# How Frame works

One root `Frame` instance coordinates a shell. `FrameRoot` renders it, while application components contribute content and use its public controllers.

## The root element

Render `FrameRoot` inside the host application's Vue mount element. The host owns `#app`; Frame owns one `.frame-root` beneath it. The public component formerly named `FrameShell` is now `FrameRoot`; update consumer imports and templates to the new name.

```html
<div id="app">
  <div class="frame-root">
    <a class="frame-skip-link" href="#frame-workspace-unique">Skip to workspace</a>
    <header class="frame-titlebar">...</header>
    <div class="frame-content">...</div>
    <footer class="frame-statusbar">...</footer>
  </div>
</div>
```

This diagram shows the primary structure; the root also owns retained content and portal infrastructure. The content element is the layout itself, without another enclosing content div. Density is recorded by `data-frame-density`. Host sizing and borders belong to the root; per-instance zoom scales its visual regions while preserving their allocation in the host.

The skip link is normally clipped out of view and appears when focused from the keyboard. Each Frame has its own workspace target, so activating the link focuses that instance's workspace. Detached popups render in the instance’s `frame-overlays` container. Typography, density and overlay layout rules live in the stylesheet; the root and overlay container supply only dynamic zoom and measured coordinates through inline custom properties. Selected theme tokens live in instance-scoped stylesheets. Use `frame-unselectable` for labels or controls that should not select text. Existing `--frame-*` theme-token names remain unchanged.

## One instance and one lifecycle

Create an instance once for each shell, usually in the host's Vue setup. `FrameRoot` provides that instance to descendants through `useFrame()`. UI actions and application API calls use the same registration, command, layout, workspace, and service behavior.

Frame delegates to focused controllers. `frame.workspace` coordinates panes and tabs; `frame.layout` holds layout preferences; `frame.status` manages status contributions. Keep domain data and backend access in application components and services rather than creating a parallel shell store.

Call `frame.dispose()` when the owning application shell ends. Keep registration disposers when a contribution may end sooner. Application-owned resources, such as backend connections, require application cleanup.

## Content and placement

A panel item supplies a Vue component, metadata, and optional props. Register a named container through `frame.panels.register`, then contribute content through `panel.registerItem`. Use `frame.panels.getItemPanel(id)?.open(id)` to reveal an item in its current panel after transfers. Workspace panes use `frame.setWorkspacePane`; document tabs use `frame.workspace.registerTab`.

Hiding a region preserves its registered content. Unregistering ends the presentation and unmounts its component. Disposing a host-owned controller or backend remains a separate decision.

See [views](../shell/views.md), [workspace](../shell/workspace.md), and [layout](../configuration/layout.md) for complete contracts.

## Packages follow responsibility

| Entry point                       | Responsibility                                                                                        |
| --------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `@frame/core`                     | Root instance, shell, shared services, and reusable controls                                          |
| `@frame/core/modules/*`           | Optional editor, chat, terminal, viewer, and notification-history implementations shipped inside Core |
| `@frame/themes`                   | Optional theme presets                                                                                |
| `@frame/tailwind`                 | Optional build integration whose generated utilities reference runtime theme variables                |
| `@frame/tauri`, `@frame/electron` | Explicit native host adapters                                                                         |

Core's main entry does not import optional modules or documentation examples. Module imports do not authenticate, send AI requests, or start processes. The host explicitly creates and activates resources with its own adapters.

## Installed capabilities

The typed chained `frame.use(moduleDescriptor)` installer and `editorModule` are implemented. Installing the editor descriptor also enables settings JSON editing. A descriptor declares its own capability key; callers do not supply aliases.

Other module descriptors and a Frame-owned chat factory remain architectural targets. Use each current module's documented explicit creation contract until its descriptor is implemented. Creating a chat and registering a shell view are separate responsibilities; chat creation must not implicitly create a sidebar.

See [optional modules](../../packages/core/src/modules/README.md) and [package boundaries](../reference/packages.md).

## One theme across the interface

The shell, controls, and application content can share `--frame-*` variables for colors, typography, spacing, radii, shadows, and motion. Tailwind is optional build tooling. It is configured by the host build and is not installed with `frame.use()`.

Use [theme variables](../styling/theme-variables.md) for application styling and [creation options](../configuration/frame-options.md) for instance configuration. Continue with [getting started](getting-started.md) to mount a shell.
