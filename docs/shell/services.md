# Banners, modals, settings, and notifications

These services present host-owned content through the same Frame instance. Examples assume the referenced Vue components and host callbacks are imported or defined in your application.

## Banner

```ts
const removeBanner = frame.registerBanner({
  id: 'myapp.notice', label: 'Notice', component: NoticeBanner,
  props: { message: 'Review your changes' },
});
frame.openBanner();
```

One banner may be registered. Fields are required `id`, `label`, `component`, and optional `props`. Use `closeBanner()` and `toggleBanner()` for presentation, or the registration cleanup to remove it. Configure `frame.layout.bannerHeight` and `bannerAlignment`; hiding retains content. See [workspace banner](workspace.md#banner).

## Modal

```ts
const modal = frame.openModal({
  id: 'myapp.properties', title: 'Properties', component: PropertiesView,
  props: { documentId: 'document-1' }, width: 640, height: 480,
});
// When the task completes:
modal.close();
```

Required fields: `id`, `title`, and `component`. Optional fields: `props`, `icon` (Vue component), `actions` (view header actions), `width`, `height`, and `maximized`. Opening an existing ID brings its current definition forward; it does not replace its props/component. Use `closeModal(id)` to close a named modal or `closeModal()` for the topmost one. These are shell-local presentations, not native windows.

### Drawers

Use `presentation: 'drawer'` in `frame.openModal()` to attach the same presentation to a shell edge. Set `drawerSide` to `'left'`, `'right'`, `'top'`, or `'bottom'`. The default is right. Left and right drawers fill the available height and take their opening size from `width`. Top and bottom drawers fill the available width and take their opening size from `height`. Set `resizable: true` to add a handle. Drag the handle or focus it and use the arrow keys along the opening axis. Home and End select the minimum and maximum size.

```ts
frame.openModal({
  id: 'myapp.properties',
  title: 'Properties',
  component: PropertiesView,
  presentation: 'drawer',
  drawerSide: 'right',
  width: 420,
  resizable: true,
  footer: PropertiesActions,
  footerAlign: 'left',
});
```

Header actions come from `actions`. Supply `footer` and optional `footerProps` to render a footer. Footer actions align right by default and can align left with `footerAlign: 'left'`.

In a Vue view, `FrameDialog` also accepts `presentation="drawer"`, `drawer-side`, `drawer-size`, and `resizable`. Use `FrameDrawer` for the Reka drawer with swipe dismissal. It takes `side`, `size`, and `resizable`, and continues to accept `swipe-direction`. Both components and `FrameAlertDialog` support a `header-actions` slot, an `actions` footer slot, and `footer-align="left"`.

For a text-entry prompt, place the form in the dialog body and supply its submit and cancel controls in the footer. `FrameQuickPanel` also accepts an optional `footer` slot and `footer-align="left"` for host-owned prompts.

## Tooltips on HTML elements

Inside a `FrameRoot` workspace or overlay, add `data-tooltip` to any native HTML element. The content can be plain text, HTML, or Markdown.

```html
<button type="button" data-tooltip="Download a copy" data-tooltip-placement="top">
  Download
</button>
```

Use `data-tooltip-trigger` to choose hover, focus, or both. The [tooltip guide](../components/tooltips.md#data-tooltips) covers defaults, reactive bindings, and custom content slots.

## Settings

See [application settings](settings.md) for JSON persistence, the optional editor,
workspace tab presentation, modified rows, and per-setting actions.

```ts
const removePreferences = frame.registerSettingsSection({
  id: 'myapp.preferences', title: 'Application',
  settings: [{
    id: 'myapp.autosave', label: 'Autosave', type: 'checkbox', default: true,
    onChange: value => { saveAutosavePreference(Boolean(value)); },
  }],
});
frame.openSettings();
```

Enable Settings with `settings: true` (the default). A section requires `id` and `title`, and accepts `description`, `settings`, and nested `children` sections. A setting requires `id`, `label`, `type`, and `default`. Types are `'text'`, `'textarea'`, `'number'`, `'checkbox'`, `'select'`, `'range'`, and `'color'`.

Optional setting fields are `description`, `placeholder`, `min`, `max`, `step`, `options` (select items), `disabled`, `getValue`, and `onChange`. Values are strings, numbers, or booleans. `getValue` reads host-owned state and `onChange` updates it; persistence remains a host decision. Return the registration cleanup when removing an application's settings contribution.

Register additional subsections independently with
`frame.settings.register(section, parentSectionId)` or
`frame.registerSettingsSection(section, parentSectionId)`. The parent must already
exist. Removing a parent removes all of its contributed descendants and values;
cleanup callbacks remain safe to call afterward.

Sections can combine generated `settings` with a custom Vue `component` and
optional `props`. The component can use `useFrame()` for settings services.
Embedded `<FrameSettings>` also offers a default slot with `{ section, settings }`
to replace the selected section's custom content while retaining generated fields.
Frame owns section registration and presentation; hosts own business rules and
durable persistence.

See [keyboard shortcuts](keybindings.md) for the command-backed shortcut editor,
context activation, conflict inspection, and user overrides.

## Notifications

```ts
frame.notify({
  title: 'Export complete', severity: 'success',
  details: 'Your file is ready.', duration: 5000,
  action: { label: 'Open', run: () => openExport() },
});
```

`title` is required. Optional fields are `id`, `severity`, `details`, `source`, `priority`, `duration`, and `action: { label, run }`. Severity is `'info'`, `'success'`, `'warning'`, or `'error'`. Notifications expire after five seconds by default; zero duration keeps one until explicitly dismissed. `notifications: false` disables their Shell presentation, not the underlying service.

Notification history is optional and belongs to [Features](../../packages/core/src/modules/README.md). Core does not install a history panel or bell automatically.

## Custom overlays

Use `FrameRoot`'s `overlays` slot for custom floating content. It receives `{ bounds, target }`. Content is hosted within the shell's measured overlay boundary. If your component teleports its own popup, use `target` rather than `document.body`. See [overlay boundaries](../configuration/layout.md).
