<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useRouter } from 'vue-router'
import { approvalApi } from './api'
const route = useRoute()
const router = useRouter()
const quick = computed(() => route.path.startsWith('/approve/quick/'))
const login = computed(() => route.path === '/login')
const currentUserID = computed(() => { void route.fullPath; return window.__APPROVAL_CURRENT_USER_ID__ })
const currentIsAdmin = computed(() => { void route.fullPath; return window.__APPROVAL_CURRENT_USER_ADMIN__ })
function bindDingTalk() { location.assign(`/dingtalk-login.html?${new URLSearchParams({mode: 'bind', return_to: route.fullPath})}`) }
async function logout() { await approvalApi.logout(); window.__APPROVAL_CURRENT_USER_ID__ = undefined; window.__APPROVAL_CURRENT_USER_ADMIN__ = undefined; await router.push('/login') }
</script>
<template>
  <div class="app-shell">
    <header v-if="!quick && !login" class="app-header"><strong><span class="brand-mark">▦</span>审批协同平台</strong><span class="header-spacer" /><span class="header-user">{{ currentIsAdmin ? '管理员' : `用户 #${currentUserID || '—'}` }}</span><el-button class="logout" text @click="bindDingTalk">绑定钉钉</el-button><el-button class="logout" text @click="logout">退出</el-button></header>
    <div v-if="!quick && !login" class="workspace"><aside class="side-nav"><router-link to="/approval/list">审批列表</router-link><router-link v-if="currentIsAdmin" to="/admin/templates">表单与流程</router-link><router-link v-if="currentIsAdmin" to="/admin/users">用户管理</router-link><router-link v-if="currentIsAdmin" to="/admin/roles">角色管理</router-link><router-link class="start-link" to="/approval/start">＋ 发起审批</router-link></aside><div class="workspace-content"><router-view /></div></div>
    <router-view v-else />
  </div>
</template>

<style scoped>.app-header{height:58px;background:#fff;border-bottom:1px solid #e5eaf0;display:flex;align-items:center;padding:0 22px;gap:15px}.app-header strong{font-size:17px;color:#1d2b3c;display:flex;align-items:center;gap:9px}.brand-mark{display:grid;place-items:center;background:#1677e8;color:white;border-radius:6px;width:26px;height:26px;font-size:17px}.header-spacer{flex:1}.header-user{color:#56677a;font-size:13px}.workspace{display:flex;min-height:calc(100dvh - 58px)}.side-nav{width:188px;flex:none;background:#fff;border-right:1px solid #e5eaf0;padding:18px 9px;display:flex;flex-direction:column;gap:5px}.side-nav a{display:block;text-decoration:none;color:#435267;padding:12px 16px;border-radius:6px;font-size:14px;font-weight:550}.side-nav a.router-link-active{background:#eaf3ff;color:#1677e8;font-weight:700;border-left:3px solid #1677e8;padding-left:13px}.side-nav a:hover{background:#f3f7fc}.side-nav .start-link{margin-top:18px;color:#1677e8;border:1px solid #bcd9f8;text-align:center}.workspace-content{flex:1;min-width:0}.logout{margin-left:0}@media(max-width:800px){.side-nav{width:100%;padding:8px 12px;flex-direction:row;overflow-x:auto;gap:2px;border-right:0;border-bottom:1px solid #e5eaf0}.side-nav a{white-space:nowrap;padding:9px 10px;font-size:13px}.side-nav a.router-link-active{border-left:0;border-bottom:2px solid #1677e8;padding:9px 10px 7px}.side-nav .start-link{margin:0}.workspace{display:block}.app-header{padding:0 16px}}</style>
