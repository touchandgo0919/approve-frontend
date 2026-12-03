<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'

const route = useRoute()
const router = useRouter()
const password = ref('')
const loading = ref(false)
const dingTalkEnabled = ref(false)
onMounted(async () => { try { dingTalkEnabled.value = (await approvalApi.dingTalkConfig()).enabled } catch { dingTalkEnabled.value = false } })
function dingTalkLogin() {
  const redirect = String(route.query.redirect || '/approval/list')
  const params = new URLSearchParams({ return_to: redirect })
  location.assign(`/dingtalk-login.html?${params}`)
}
async function login() {
  if (!password.value) { ElMessage.warning('请输入测试密码'); return }
  loading.value = true
  try {
    const user = await approvalApi.login(password.value)
    window.__APPROVAL_CURRENT_USER_ID__ = user.id
    window.__APPROVAL_CURRENT_USER_ADMIN__ = user.admin
    password.value = ''
    const redirect = String(route.query.redirect || '/approval/list')
    await router.replace(redirect.startsWith('/') && !redirect.startsWith('//') ? redirect : '/approval/list')
  } catch (e) { ElMessage.error(String(e)) }
  finally { loading.value = false }
}
</script>
<template>
  <main class="login-page"><el-card class="login-card"><h1>审批协同平台</h1><p>登录后管理审批单、用户、角色和流程。</p><el-button type="primary" size="large" :disabled="!dingTalkEnabled" @click="dingTalkLogin">钉钉登录</el-button><p v-if="!dingTalkEnabled" class="login-hint">钉钉应用尚未配置，暂时使用测试账号。</p><div class="login-divider">或使用管理员测试密码</div><el-input v-model="password" type="password" show-password size="large" placeholder="测试密码" autocomplete="current-password" @keyup.enter="login" /><el-button size="large" :loading="loading" @click="login">测试账号登录</el-button></el-card></main>
</template>
<style scoped>.login-page{min-height:100dvh;display:grid;place-items:center;padding:24px}.login-card{width:min(420px,100%);padding:10px}.login-card h1{margin:0 0 10px;font-size:24px}.login-card p{color:#7b8797;line-height:1.6;margin-bottom:24px}.login-card .el-button{width:100%;margin-top:18px}.login-card .login-hint{font-size:12px;margin:7px 0 0}.login-divider{text-align:center;color:#9aa7b5;font-size:12px;margin:23px 0 4px}</style>
