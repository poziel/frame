import {createApp} from 'vue';
import {TooltipPlugin} from '@frame/core';
import DirectiveExamples from './DirectiveExamples.vue';

createApp(DirectiveExamples).use(TooltipPlugin).mount('#app');
