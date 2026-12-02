<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'

const route = useRoute()
const router = useRouter()
const password = ref('')
const loading = ref(false)
async function login() {
  if (!password.value) { ElMessage.warning('请输入测试密码'); return }
  loading.value = true
  try {
    const user = await approvalApi.login(password.value)
    window.__APPROVAL_CURRENT_USER_ID__ = user.id
    password.value = ''
    const redirect = String(route.query.redirect || '/approval/list')
    await router.replace(redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/approval/list')
  } catch (e) { ElMessage.error(String(e)) }
  finally { loading.value = false }
}
</script>
<template>
  <main class="login-page"><el-card class="login-card"><h1>审批协同平台</h1><p>使用管理员测试密码，管理审批单、用户、角色和流程。</p><el-input v-model="password" type="password" show-password size="large" placeholder="测试密码" autocomplete="current-password" @keyup.enter="login" /><el-button type="primary" size="large" :loading="loading" @click="login">登录</el-button></el-card></main>
</template>
<style scoped>.login-page{min-height:100dvh;display:grid;place-items:center;padding:24px}.login-card{width:min(420px,100%);padding:10px}.login-card h1{margin:0 0 10px;font-size:24px}.login-card p{color:#7b8797;line-height:1.6;margin-bottom:24px}.login-card .el-button{width:100%;margin-top:18px}</style>
