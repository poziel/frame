<script setup lang="ts">
import {useFrame} from '../../framework/useFrame';
import MenuItemsContent from './MenuItemsContent.vue';

const frame = useFrame();
const navigation = frame.shell.navigation;
</script>

<template>
  <nav
    class="frame-shell-navigation menu menu-horizontal"
    :aria-label="frame.shell.navigationLabel"
  >
    <MenuItemsContent
      :items="navigation.items.value"
      :visible="
        (id) =>
          !!navigation.getItemState(id)?.visible &&
          !!navigation.getItemState(id)?.available
      "
      :enabled="navigation.enabled"
      :activate="navigation.activate"
      :active-state="(id) => navigation.getItemState(id)?.active ?? false"
      :badge="
        (id) =>
          navigation.getItemState(id)?.badgeVisible
            ? navigation.getItemState(id)?.badge
            : undefined
      "
      display="both"
    />
  </nav>
</template>

<style scoped lang="scss">
.frame-shell-navigation {
  display: flex;
  align-items: center;
  min-width: 0;
  flex: 1;
  overflow: auto;
  /* Shared space between shell navigation contributions. @token --frame-gap @context */
  gap: var(--frame-gap);
}
</style>
