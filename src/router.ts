import { createRouter, createWebHistory } from 'vue-router'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/approval/templates' },
    { path: '/approval/templates', component: () => import('./views/ApprovalTemplateConfig.vue') },
    { path: '/approval/instances/:id', component: () => import('./views/InstancePage.vue') },
    { path: '/approve/quick/:token', component: () => import('./views/QuickApprove.vue') },
  ],
})
