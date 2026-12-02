import { createRouter, createWebHistory } from 'vue-router'
import { approvalApi } from './api'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/approval/templates' },
    { path: '/login', component: () => import('./views/Login.vue') },
    { path: '/approval/start', component: () => import('./views/StartApproval.vue') },
    { path: '/approval/templates', component: () => import('./views/ApprovalTemplateConfig.vue') },
    { path: '/approval/instances/:id', component: () => import('./views/InstancePage.vue') },
    { path: '/approve/quick/:token', component: () => import('./views/QuickApprove.vue') },
  ],
})

router.beforeEach(async to => {
  if (to.path === '/login' || to.path.startsWith('/approve/quick/')) return true
  try {
    const session = await approvalApi.session()
    window.__APPROVAL_CURRENT_USER_ID__ = session.id
    return true
  } catch {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
})
