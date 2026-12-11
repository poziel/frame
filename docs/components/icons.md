# Icons

Use `Icon` from `@frame/core` to render a single glyph. Bare names use Frame's bundled Microsoft Codicons. Other Iconify collections load on demand.

## Features

### Identify a source file

Use a bundled icon beside content without loading a separate icon library in the host.

<!-- frame:example id="icons.file-icon" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { Icon } from '@frame/core';
const demoSize = 20;
</script>
<template>
<Icon :name="&quot;file-code&quot;" :size="demoSize" />
</template>
```

### Mark an application action

A small action icon aligns with compact toolbar content. Supply the surrounding action’s accessible name separately.

<!-- frame:example id="icons.action-icon" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { Icon } from '@frame/core';
const demoSize = 16;
</script>
<template>
<Icon :name="&quot;refresh&quot;" :size="demoSize" />
</template>
```

### Choose an icon collection explicitly

An explicit collection prefix keeps icon selection deliberate when several collections share a name.

<!-- frame:example id="icons.explicit-pack" -->

```vue
<script setup lang="ts">
import { h, ref, shallowRef, onBeforeUnmount } from 'vue';
import { Icon } from '@frame/core';
const demoSize = 24;
</script>
<template>
<Icon :name="&quot;home&quot;" :pack="&quot;codicon&quot;" :size="demoSize" />
</template>
```

Use either `pack="lucide" name="house"` or `name="lucide/house"` to select a collection. The collection in a qualified name takes precedence over `pack`. Existing Iconify names such as `lucide:house` also work.

### Set color and animate a loading icon

```vue
<Icon name="loading" :size="20" color="--frame-accent" spin />
```

Size is in pixels. Color accepts CSS values such as `rebeccapurple`, `#7254cb`, or `var(--frame-accent)`, as well as a bare custom property name. An explicit color overrides the glyph's original colors. Spin follows the user's reduced-motion preference.

### Pass icons to other components

Icon-bearing APIs use `ComponentSource<IconProps>`. You can pass an icon name, a props object, or Vue content such as a component definition or an icon created with `h(Icon, props)`.

```vue
<script setup lang="ts">
import {h} from 'vue';
import {Button, Icon, type IconProps} from '@frame/core';

const refreshIcon = {
  name: 'codicon/refresh',
  size: 18,
  color: '--frame-accent',
} satisfies IconProps;

const refreshGlyph = h(Icon, refreshIcon);
</script>

<template>
  <Button label="Refresh" :icon="refreshIcon" />
  <Button label="Refresh" :icon="refreshGlyph" />
</template>
```

If your own component accepts `ComponentSource<IconProps>`, render it with the shared renderer. The `shorthand` prop identifies which prop receives a string source.

```vue
<ComponentSourceRenderer :source="icon" :component="Icon" shorthand="name" />
```

## APIs

<!-- frame:generated api="icons" -->

### Icon

Source: `packages/core/src/components/data-display/Icon.vue`

#### Properties

| Name               | Type                                                  | Default  | Description                                                                             |
| ------------------ | ----------------------------------------------------- | -------- | --------------------------------------------------------------------------------------- |
| `name`             | `string`                                              | Required | Bundled icon name or a qualified `pack/name` (also accepts `pack:name`).                |
| `pack`             | `string \| undefined`                                 | Omitted  | Iconify collection for an unqualified name. Defaults to bundled Codicons.               |
| `size`             | `number \| undefined`                                 | 16       | Icon width and height in pixels. Defaults to 16 in a standalone icon.                   |
| `color`            | `string \| undefined`                                 | Omitted  | CSS color or custom property name. Defaults to the icon's original colors.              |
| `spin`             | `boolean \| undefined`                                | false    | Rotates continuously when the user allows motion.                                       |
| `angle`            | `number \| undefined`                                 | Omitted  | Static rotation in degrees.                                                             |
| `flipHorizontal`   | `boolean \| undefined`                                | false    | Mirrors the icon horizontally.                                                          |
| `flipVertical`     | `boolean \| undefined`                                | false    | Mirrors the icon vertically.                                                            |
| `tooltip`          | `ControlTooltipSource \| undefined`                   | Omitted  | Tooltip text, options, or Vue content. False disables it. Defaults to the native title. |
| `tooltipPlacement` | `"left" \| "top" \| "bottom" \| "right" \| undefined` | Omitted  | Preferred side when the tooltip options do not specify a placement.                     |

#### Events

No declared entries.

#### Slots

| Name      | Parameters | Return type  | Description                                     |
| --------- | ---------- | ------------ | ----------------------------------------------- |
| `tooltip` | `None`     | `VNodeChild` | Custom tooltip content for the decorative icon. |

#### Exposed API

No declared entries.

<!-- /frame:generated -->

## Styling

Use the shared theme variables in application content. Component-specific declarations and their defaults are listed below.

<!-- frame:generated styles="icons" -->

| CSS variable                                 | Theme path                                 | Default expression                                          | Purpose                                                                                                                                                     | Context                                                                              |
| -------------------------------------------- | ------------------------------------------ | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `--frame-icon-button-frame-icon-margin`      | `frame.icon.button.frame.icon.margin`      | `0`                                                         | Outer spacing for .frame-icon-button > .frame-icon.                                                                                                         | `.frame-icon-button > .frame-icon`                                                   |
| `--frame-titlebar-button-width`              | `frame.titlebar.button.width`              | `26px`                                                      | Branding glyph dimensions share header control sizing.                                                                                                      | `.frame-web-app-mark :deep(svg), .frame-web-app-mark :deep(.frame-icon)`             |
| `--frame-settings-category-frame-icon-width` | `frame.settings.category.frame.icon.width` | `16px`                                                      | Width for .settings-category > .frame-icon, .settings-category > .settings-disclosure-spacer.                                                               | `.settings-category > .frame-icon, .settings-category > .settings-disclosure-spacer` |
| `--frame-activity-icon-size`                 | `frame.activity.icon.size`                 | `28px`                                                      | Default used by --bar-icon-size on .navigation-bar. Used when --frame-navigation-icon-size and --frame-view-icon-size is unset.                             | `.panel-bar .rail-button > :is(svg, .frame-icon)`                                    |
| `--frame-view-icon-size`                     | `frame.view.icon.size`                     | `var(     --frame-activity-icon-size,     28px   )`         | Default used by --bar-icon-size on .navigation-bar. Used when --frame-navigation-icon-size is unset.                                                        | `.panel-bar .rail-button > :is(svg, .frame-icon)`                                    |
| `--frame-activity-compact-icon-size`         | `frame.activity.compact.icon.size`         | `18px`                                                      | Default used by --bar-icon-size on .navigation-bar.bar-compact. Used when --frame-navigation-compact-icon-size and --frame-view-compact-icon-size is unset. | `.panel-bar.panel-bar-compact .rail-button > :is(svg, .frame-icon)`                  |
| `--frame-view-compact-icon-size`             | `frame.view.compact.icon.size`             | `var(     --frame-activity-compact-icon-size,     18px   )` | Default used by --bar-icon-size on .navigation-bar.bar-compact. Used when --frame-navigation-compact-icon-size is unset.                                    | `.panel-bar.panel-bar-compact .rail-button > :is(svg, .frame-icon)`                  |
| `--frame-icon-line-height`                   | `frame.icon.line.height`                   | `1`                                                         | Text line height for .frame-icon.                                                                                                                           | `.frame-icon`                                                                        |
| `--frame-icon-svg-width`                     | `frame.icon.svg.width`                     | `100%`                                                      | Width for .frame-icon > svg.                                                                                                                                | `.frame-icon > svg`                                                                  |
| `--frame-icon-svg-height`                    | `frame.icon.svg.height`                    | `100%`                                                      | Height for .frame-icon > svg.                                                                                                                               | `.frame-icon > svg`                                                                  |

Expressions are preserved as written; their computed values depend on the active theme and component state.

<!-- /frame:generated -->
