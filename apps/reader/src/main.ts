import { createApp } from 'vue';
import App from './App.vue';
import { i18n } from './i18n';
import { router } from './router';
import '@ludex/ui/styles/tokens.css';
import '@ludex/ui/styles/base.css';

createApp(App).use(i18n).use(router).mount('#app');
