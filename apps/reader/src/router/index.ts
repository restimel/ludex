import { createRouter, createWebHistory } from 'vue-router';
import CatalogView from '@/views/CatalogView.vue';

export const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    /* A new step starts at the top of the page; back and forward restore the position. */
    scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
    routes: [
        { path: '/', name: 'catalog', component: CatalogView },
        {
            path: '/preview',
            name: 'preview',
            component: () => import('@/views/PreviewView.vue'),
        },
        {
            path: '/game/:gameId',
            name: 'game',
            component: () => import('@/views/GameView.vue'),
        },
        {
            path: '/game/:gameId/glossary',
            name: 'glossary',
            component: () => import('@/views/GlossaryView.vue'),
        },
        {
            path: '/game/:gameId/read/:sectionId/:stepId?',
            name: 'read',
            component: () => import('@/views/ReaderView.vue'),
        },
    ],
});
