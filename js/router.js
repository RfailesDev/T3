import { createRouter, createWebHashHistory } from 'vue-router';
import { useAuthStore } from './store.js';

// Dynamic imports for views to keep strict separation logic
import Login from './views/Login.js';
import Register from './views/Register.js';
import Dashboard from './views/Dashboard.js';
import Board from './views/Board.js';

const routes = [
    { path: '/login', component: Login, meta: { guest: true } },
    { path: '/register', component: Register, meta: { guest: true } },
    { path: '/', component: Dashboard, meta: { requiresAuth: true } },
    { path: '/board/:hash', component: Board, meta: { public: true } },
];

const router = createRouter({
    history: createWebHashHistory(),
    routes
});

router.beforeEach((to, from, next) => {
    const auth = useAuthStore();
    
    if (to.meta.requiresAuth && !auth.isAuthenticated) {
        next('/login');
    } else if (to.meta.guest && auth.isAuthenticated) {
        next('/');
    } else {
        next();
    }
});

export default router;
