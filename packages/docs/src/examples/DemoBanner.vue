<script setup lang="ts">
import {useFrame} from '@frame/core';

const frame = useFrame();
</script>
<template>
  <div class="demo-banner"
    ><div
      ><strong>Review workspace</strong
      ><p>This application-owned banner appears above the workspace.</p></div
    ><button class="sample-button" @click="frame.closeBanner()"
      >Dismiss</button
    ></div
  >
</template>
