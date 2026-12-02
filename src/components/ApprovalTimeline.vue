<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'
import FormSummary from './FormSummary.vue'
import type { Detail, Task } from '../types'

const props = defineProps<{ instanceId: number; viewerId?: number; applicantName?: string }>()
const detail = ref<Detail | null>(null)
const loading = ref(false)
const copying = ref<number | null>(null)
const now = ref(Date.now())
let timer: ReturnType<typeof setInterval> | undefined
const activeStep = computed(() => detail.value?.instance.current_step ?? 0)
const tasksAt = (step: number) => detail.value?.tasks.filter(t => t.step_order === step) || []
function displayTime(value?: string | null) { return value ? new Date(value).toLocaleString('zh-CN') : '' }
function duration(task: Task) {
  const start = new Date(task.created_at).getTime()
  const end = task.handled_at ? new Date(task.handled_at).getTime() : now.value
  const hours = Math.max(0, Math.floor((end - start) / 3600000))
  return hours < 1 ? '不足 1 小时' : hours < 24 ? `${hours} 小时` : `${Math.floor(hours / 24)} 天 ${hours % 24} 小时`
}
function stepStatus(step: number) {
  if (!detail.value) return 'wait'
  if (detail.value.instance.status === 'CANCELED' && step >= activeStep.value) return 'wait'
  if (step > activeStep.value) return 'wait'
  if (step === activeStep.value && detail.value.instance.status === 'PENDING') return 'process'
  if (tasksAt(step).some(t => t.status === 'REJECTED')) return 'error'
  return 'success'
}
async function load() { loading.value = true; try { detail.value = await approvalApi.detail(props.instanceId) } catch (e) { ElMessage.error(String(e)) } finally { loading.value = false } }
onMounted(() => { void load(); timer = setInterval(() => { now.value = Date.now() }, 60_000) })
onUnmounted(() => { if (timer) clearInterval(timer) })
watch(() => props.instanceId, load)
async function copyLink(task: Task) {
  copying.value = task.id
  try {
    const { url } = await approvalApi.refresh(task.id)
    const absoluteURL = new URL(url, location.origin).href
    const title = detail.value?.instance.title || ''
    const applicant = props.applicantName || String(detail.value?.instance.applicant_id || '')
    await navigator.clipboard.writeText(`【待审批】${applicant}提交了《${title}》，请点击处理：${absoluteURL}`)
    ElMessage.success('已复制审批链接，新链接 48 小时内有效')
    await load()
  } catch (e) { ElMessage.error(`复制失败：${String(e)}`) } finally { copying.value = null }
}
defineExpose({ reload: load })
</script>

<template>
  <section v-loading="loading" class="approval-timeline">
    <div class="timeline-heading"><h2>审批进度</h2><el-tag v-if="detail" :type="detail.instance.status === 'APPROVED' ? 'success' : detail.instance.status === 'REJECTED' ? 'danger' : 'info'">{{ detail.instance.status }}</el-tag></div>
    <el-empty v-if="!detail" description="暂无审批记录" :image-size="80" />
    <section v-if="detail" class="form-panel"><h3>申请表单</h3><FormSummary :form-data="detail.instance.form_data" :fields="detail.instance.snapshot_form_schema || []" :attachments="detail.attachments || []" /></section>
    <el-timeline v-if="detail">
      <el-timeline-item v-for="node in detail.instance.snapshot_nodes" :key="node.step" :type="stepStatus(node.step) === 'success' ? 'success' : stepStatus(node.step) === 'error' ? 'danger' : 'primary'" :hollow="stepStatus(node.step) === 'wait'" :timestamp="`第 ${node.step} 步 · ${node.type === 'OR' ? '或签' : '会签'}`" placement="top">
        <div class="timeline-node"><strong>{{ node.name }}</strong><span class="muted">{{ stepStatus(node.step) === 'wait' ? '待执行' : stepStatus(node.step) === 'process' ? '审批中' : stepStatus(node.step) === 'error' ? '已驳回' : '已完成' }}</span></div>
        <div v-if="!tasksAt(node.step).length" class="muted future-approvers">审批人：{{ node.approvers.map(a => a.name).join('、') }}</div>
        <div v-for="task in tasksAt(node.step)" :key="task.id" class="task-line">
          <div><b>{{ node.approvers.find(a => a.id === task.approver_id)?.name || task.approver_id }}</b><el-tag size="small" :type="task.status === 'APPROVED' ? 'success' : task.status === 'REJECTED' ? 'danger' : 'info'">{{ task.status === 'PENDING' ? '待审批' : task.status === 'APPROVED' ? '已同意' : task.status === 'REJECTED' ? '已驳回' : '已跳过' }}</el-tag><span class="muted">{{ task.status === 'PENDING' ? '已等待' : '耗时' }} {{ duration(task) }}</span></div>
          <p v-if="task.comment">意见：{{ task.comment }}</p><small v-if="task.handled_at" class="muted">{{ displayTime(task.handled_at) }}</small>
          <div v-if="task.action_data && Object.keys(task.action_data).length" class="task-form"><strong>节点表单</strong><FormSummary :form-data="task.action_data" :fields="node.form_schema || []" :attachments="detail.attachments || []" /></div>
          <el-button v-if="viewerId === detail.instance.applicant_id && detail.instance.status === 'PENDING' && task.status === 'PENDING'" size="small" type="primary" plain :loading="copying === task.id" @click="copyLink(task)">一键复制审批链接 / 催办</el-button>
        </div>
      </el-timeline-item>
    </el-timeline>
  </section>
</template>

<style scoped>
.approval-timeline{padding:20px 24px;background:#fff;border-radius:12px}.timeline-heading,.timeline-node{display:flex;align-items:center;justify-content:space-between;gap:12px}.timeline-heading h2{margin:0 0 22px;font-size:19px}.form-panel{border:1px solid #e8edf2;border-radius:9px;padding:4px 16px;margin:0 0 24px}.form-panel h3{font-size:16px;margin:15px 0}.timeline-node{margin-bottom:10px}.task-line{padding:12px 14px;margin:8px 0;border:1px solid #e8edf2;border-radius:8px}.task-line>div{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.task-line p{margin:8px 0;white-space:pre-wrap;overflow-wrap:anywhere}.task-line .el-button{margin-top:9px}.future-approvers{margin-bottom:14px}
@media(max-width:600px){.approval-timeline{padding:18px 14px}}
</style>
