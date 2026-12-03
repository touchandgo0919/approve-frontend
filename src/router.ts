import { createRouter, createWebHistory } from 'vue-router'
import { approvalApi } from './api'

export const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', redirect: '/approval/list' },
    { path: '/login', component: () => import('./views/Login.vue') },
    { path: '/approval/start', component: () => import('./views/StartApproval.vue') },
    { path: '/approval/list', component: () => import('./views/ApprovalList.vue') },
    { path: '/approval/templates', redirect: '/admin/templates' },
    { path: '/admin', redirect: '/admin/templates' },
    { path: '/admin/templates', component: () => import('./views/ApprovalTemplateConfig.vue') },
    { path: '/admin/users', component: () => import('./views/DirectoryPage.vue') },
    { path: '/admin/roles', component: () => import('./views/DirectoryPage.vue') },
    { path: '/approval/instances/:id', component: () => import('./views/InstancePage.vue') },
    { path: '/approve/quick/:token', component: () => import('./views/QuickApprove.vue') },
  ],
})

router.beforeEach(async to => {
  if (to.path === '/login' || to.path.startsWith('/approve/quick/')) return true
  try {
    const session = await approvalApi.session()
    window.__APPROVAL_CURRENT_USER_ID__ = session.id
    window.__APPROVAL_CURRENT_USER_ADMIN__ = session.admin
    if (to.path.startsWith('/admin') && !session.admin) return '/approval/start'
    return true
  } catch {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
})
