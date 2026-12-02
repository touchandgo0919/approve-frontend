<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'
import FormSummary from '../components/FormSummary.vue'
import NodeActionForm from '../components/NodeActionForm.vue'
import type { Detail, Field } from '../types'

const route = useRoute()
const token = computed(() => String(route.params.token || ''))
const detail = ref<Detail | null>(null)
const fields = ref<Field[]>([])
const loading = ref(true)
const submitting = ref(false)
const state = ref<'ready' | 'expired' | 'done' | 'error'>('ready')
const result = ref('')
const dialog = ref(false)
const action = ref<'approve' | 'reject'>('approve')
const comment = ref('')
const actionForm = ref<InstanceType<typeof NodeActionForm> | null>(null)
const currentNode = computed(() => detail.value?.instance.snapshot_nodes.find(n => n.step === detail.value?.instance.current_step))
const history = computed(() => detail.value?.tasks.filter(t => t.status !== 'PENDING') || [])
function format(date?: string | null) { return date ? new Date(date).toLocaleString('zh-CN') : '' }
async function load() {
  loading.value = true
  try { const data = await approvalApi.quick(token.value); detail.value = data.detail; fields.value = data.fields || []; state.value = 'ready' }
  catch (e) { state.value = String(e).includes('expired') || String(e).includes('已处理') || String(e).includes('state changed') ? 'expired' : 'error' }
  finally { loading.value = false }
}
onMounted(load); watch(token, load)
function open(which: 'approve' | 'reject') { action.value = which; comment.value = ''; dialog.value = true }
async function submit() {
  submitting.value = true
  try { const formData = action.value === 'approve' ? actionForm.value?.collect() || {} : {}; const updated = await approvalApi.act(action.value, token.value, comment.value, formData); detail.value = updated; result.value = action.value === 'approve' ? '已同意' : '已驳回'; state.value = 'done'; dialog.value = false }
  catch (e) { ElMessage.error(String(e)) }
  finally { submitting.value = false }
}
</script>

<template>
  <main class="quick-page">
    <div class="quick-top"><span class="brand">审批处理</span><span class="muted">安全快捷链接</span></div>
    <div v-if="loading" class="state-card" v-loading="loading">正在加载审批单…</div>
    <div v-else-if="state !== 'ready'" class="state-card"><div class="state-icon">{{ state === 'done' ? '✓' : '!' }}</div><h1>{{ state === 'done' ? result : state === 'expired' ? '链接已失效或审批已处理' : '暂时无法加载' }}</h1><p>{{ state === 'done' ? '处理结果已记录，可以关闭此页面。' : state === 'expired' ? '请联系发起人重新复制审批链接。' : '请稍后重试，或联系发起人。' }}</p><el-button v-if="state === 'error'" @click="load">重试</el-button></div>
    <template v-else-if="detail">
      <section class="quick-card title-card"><div class="eyebrow">待审批 · {{ currentNode?.name }}</div><h1>{{ detail.instance.title }}</h1><p>业务类型 {{ detail.instance.biz_type }} · 单据 #{{ detail.instance.biz_id }}</p></section>
      <section class="quick-card"><h2>申请表单</h2><FormSummary :form-data="detail.instance.form_data" :fields="fields" :attachments="detail.attachments" :quick-token="token" /></section>
      <section class="quick-card"><h2>审批记录</h2><p v-if="!history.length" class="muted">暂无历史记录</p><div v-for="item in history" :key="item.id" class="history-row"><div><strong>{{ item.node_name }}</strong><span :class="item.status === 'REJECTED' ? 'red' : ''">{{ item.status === 'APPROVED' ? '同意' : item.status === 'REJECTED' ? '驳回' : '跳过' }}</span></div><small class="muted">审批人 {{ item.approver_id }} · {{ format(item.handled_at) }}</small><p v-if="item.comment">{{ item.comment }}</p><FormSummary v-if="item.action_data && Object.keys(item.action_data).length" :form-data="item.action_data" :fields="detail.instance.snapshot_nodes.find(n => n.step === item.step_order)?.form_schema || []" :attachments="detail.attachments" :quick-token="token" /></div></section>
      <div class="action-bar"><el-button size="large" class="reject-button" @click="open('reject')">驳回</el-button><el-button size="large" type="primary" class="approve-button" @click="open('approve')">同意</el-button></div>
    </template>
    <el-dialog v-model="dialog" :title="action === 'approve' ? '确认同意' : '确认驳回'" width="min(520px, calc(100vw - 32px))"><p v-if="action === 'approve' && currentNode?.form_schema?.length" class="muted">请填写本节点表单</p><NodeActionForm v-if="action === 'approve' && currentNode?.form_schema?.length" ref="actionForm" :fields="currentNode.form_schema" :quick-token="token" /><el-input v-model="comment" type="textarea" :rows="3" maxlength="5000" show-word-limit placeholder="填写审批意见（选填）" /><template #footer><el-button @click="dialog = false">取消</el-button><el-button :type="action === 'approve' ? 'primary' : 'danger'" :loading="submitting" @click="submit">确认{{ action === 'approve' ? '同意' : '驳回' }}</el-button></template></el-dialog>
  </main>
</template>

<style scoped>
.quick-page{max-width:560px;min-height:100dvh;margin:auto;padding:0 16px calc(108px + env(safe-area-inset-bottom));background:#f5f7fa}.quick-top{height:56px;display:flex;align-items:center;justify-content:space-between;font-size:13px}.brand{font-weight:700;font-size:17px;color:#1d3654}.quick-card,.state-card{background:#fff;border-radius:16px;padding:20px;margin-bottom:14px;box-shadow:0 3px 14px #1c36500b}.title-card{background:linear-gradient(135deg,#ecf5ff,#fff);padding:24px 20px}.eyebrow{color:#2875cf;font-weight:600;font-size:13px}.title-card h1{font-size:23px;line-height:1.4;margin:12px 0}.title-card p{color:#768596;font-size:13px;margin:0}.quick-card h2{font-size:16px;margin:0 0 16px}.field-row{display:flex;justify-content:space-between;gap:16px;border-top:1px solid #f0f2f5;padding:12px 0;font-size:14px}.field-row span{color:#7d8998;flex:none}.field-row strong{text-align:right;overflow-wrap:anywhere;min-width:0;font-weight:500}.history-row{padding:12px 0;border-top:1px solid #f0f2f5}.history-row>div{display:flex;justify-content:space-between}.history-row span{color:#24905c}.history-row .red{color:#d95757}.history-row small{display:block;margin-top:5px}.history-row p{margin:7px 0 0;white-space:pre-wrap;overflow-wrap:anywhere}.action-bar{position:fixed;bottom:0;left:0;right:0;max-width:560px;margin:auto;padding:12px 16px calc(12px + env(safe-area-inset-bottom));display:flex;gap:12px;background:#fff;box-shadow:0 -6px 24px #1c365016}.action-bar .el-button{flex:1;height:48px;margin:0;font-size:16px;font-weight:600}.reject-button{color:#c95252;border-color:#ebb8b8}.state-card{text-align:center;margin-top:72px;padding:44px 22px}.state-card h1{font-size:21px}.state-card p{color:#84909e;line-height:1.6}.state-icon{width:52px;height:52px;border-radius:50%;background:#eaf3ff;color:#367acf;display:grid;place-items:center;font-size:28px;margin:0 auto 18px}
</style>
