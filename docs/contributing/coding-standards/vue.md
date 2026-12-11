# Vue components

Apply the [TypeScript](typescript.md), [HTML](html.md), and [CSS](css.md) rules
inside the corresponding sections of a single-file component.

Use `<script setup lang="ts">`, then `<template>`, then `<style>` unless an
existing component has a concrete reason for a different arrangement. Keep
scripts and styles unindented relative to their block boundary; indent their
own contents normally. Leave one blank line between top-level blocks.
Prefer scoped styles for component-private rules.
Global theme infrastructure and intentionally shared stylesheet entry points
remain global.

Authored Core styles use `<style lang="scss">` or
`<style scoped lang="scss">`. Adding the language must preserve an existing
block's scoped/global behavior. Keep private SCSS inside the component by
default, even when substantial. Load shared Sass tools with `@use` inside the
style block. Separate sheets serve shared responsibilities. Relocating styles
requires verifying loading and cascade behavior. See [CSS and SCSS](css.md) for reuse conventions and
[style architecture](../../styling/style-architecture.md) for current ownership.

Use Composition API refs, computed values, and lifecycle hooks for component-local
presentation. Stateful framework controllers belong in classes; wrapping an
entire setup function in a class is not required. Do not move framework state
into a component or create a parallel shell store to satisfy a style rule.

Define explicit typed props, emitted events, slots, and exposed methods.
Declare a named `<ComponentName>Props` interface near the top of the script and
pass it to `defineProps<...>()`. Extend shared prop interfaces on the same
line when they fit. Components with no props can omit the interface.

Prefer one line per import. Wrap a Vue import when it exceeds 140 columns or
contains comments that need their own lines. Keep one blank line before each
documented prop or slot after the first. Separate setup declarations by
responsibility, and give nontrivial computed values a short comment explaining
the decision or dependency they encode.

Document public behavior with TSDoc, including defaults, ownership, and cleanup
where relevant. Document named functions and give them explicit return types.
Use descriptive handler names for nontrivial interactions.
Keep template expressions small; extract business logic and substantial state
transitions into their owning methods or computed values.

Use PascalCase for imported Vue components and kebab-case for HTML attributes,
component props in templates, and emitted event bindings. Retain Vue directives
and their shorthand forms. Give repeated stateful elements stable domain keys.
Do not use `v-html` for untrusted content.

Templates use double-quoted attributes. Keep short attribute lists on the tag
line and wrap longer lists. For wrapped tags, put `>` or `/>` after the final
attribute and start the next node on its own line when laying out a tree. Keep
explicit closing tags, except for void HTML elements and self-closing Vue
components. Preserve significant inline whitespace.

Use theme variables in styles. Portaled elements must use the existing theme
and overlay integration; do not assume scoped selectors or inheritance from a
component's original DOM parent will reach a portal.

The project formatter handles all three SFC sections and then applies member
spacing and parameter conventions to script blocks. Raw Prettier alone is not
the complete project format.
