import { createApp } from 'vue';
import { createPinia } from 'pinia';
import router from './router.js';

// Root component logic
const App = {
    template: `
        <router-view></router-view>
    `
};

const app = createApp(App);
const pinia = createPinia();

app.use(pinia);
app.use(router);

app.mount('#app');
