<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useRouter } from 'vue-router'
import { approvalApi } from './api'
const route = useRoute()
const router = useRouter()
const quick = computed(() => route.path.startsWith('/approve/quick/'))
const login = computed(() => route.path === '/login')
async function logout() { await approvalApi.logout(); window.__APPROVAL_CURRENT_USER_ID__ = undefined; await router.push('/login') }
</script>
<template>
  <div class="app-shell">
    <header v-if="!quick && !login" class="app-header"><strong>审批中心</strong><router-link to="/approval/start">发起审批</router-link><router-link to="/admin/templates">管理端 · 表单与流程</router-link><el-button class="logout" text @click="logout">退出</el-button></header>
    <router-view />
  </div>
</template>

<style scoped>.logout{margin-left:auto}</style>
