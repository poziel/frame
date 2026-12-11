import {createApp} from 'vue';
import {TooltipPlugin} from '@frame/core';
import App from './App.vue';
import './preview.css';

createApp(App).use(TooltipPlugin).mount('#app');
