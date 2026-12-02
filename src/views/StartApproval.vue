<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'
import type { Field, SnapshotNode } from '../types'

const router = useRouter()
const bizType = ref('EXPENSE')
const bizId = ref(Date.now())
const title = ref('设备采购报销')
const fields = ref<Field[]>([])
const values = reactive<Record<string, string | number | boolean>>({ amount: 6200, category: 'hardware', description: '测试审批流程' })
const previewNodes = ref<SnapshotNode[] | null>(null)
const loading = ref(false)
async function loadFields() {
  previewNodes.value = null
  try { fields.value = await approvalApi.fields(bizType.value) }
  catch (e) { fields.value = []; ElMessage.error(String(e)) }
}
watch(bizType, loadFields)
onMounted(loadFields)
function formData(): Record<string, unknown> {
  const data: Record<string, unknown> = {}
  for (const field of fields.value) {
    const value = values[field.name]
    if (value === undefined || value === '') continue
    if (field.type === 'number') {
      const number = Number(value)
      if (!Number.isFinite(number)) throw new Error(`${field.label}必须是有效数字`)
      data[field.name] = number
    } else { data[field.name] = value }
  }
  return data
}
async function preview() {
  loading.value = true
  try { previewNodes.value = (await approvalApi.preview(bizType.value, formData())).snapshot_nodes }
  catch (e) { ElMessage.error(String(e)) } finally { loading.value = false }
}
async function start() {
  if (!Number.isSafeInteger(bizId.value) || bizId.value <= 0 || !title.value.trim()) { ElMessage.warning('请填写标题与正整数单据 ID'); return }
  loading.value = true
  try {
    const instance = await approvalApi.start({ biz_type: bizType.value, biz_id: bizId.value, title: title.value.trim(), form_data: formData() })
    await router.push(`/approval/instances/${instance.id}`)
  } catch (e) { ElMessage.error(String(e)) } finally { loading.value = false }
}
</script>
<template>
  <main class="page start-page"><h1>发起测试审批</h1><p class="muted">选择业务类型并填写摘要；提交后可在详情页复制审批链接。</p>
    <el-card class="form-card"><el-form label-position="top"><el-form-item label="业务类型"><el-select v-model="bizType"><el-option label="费用报销 EXPENSE" value="EXPENSE" /><el-option label="合同 CONTRACT" value="CONTRACT" /></el-select></el-form-item><el-form-item label="单据 ID"><el-input-number v-model="bizId" :min="1" :max="9007199254740991" controls-position="right" /></el-form-item><el-form-item label="审批标题"><el-input v-model="title" maxlength="200" /></el-form-item><el-divider>表单摘要</el-divider><el-form-item v-for="field in fields" :key="field.name" :label="field.label"><el-switch v-if="field.type === 'boolean'" v-model="values[field.name]" /><el-input-number v-else-if="field.type === 'number'" v-model="values[field.name]" :controls="false" /><el-input v-else v-model="values[field.name]" :placeholder="field.name" /></el-form-item></el-form><div class="actions"><el-button :loading="loading" @click="preview">预览流程</el-button><el-button type="primary" :loading="loading" @click="start">发起审批</el-button></div></el-card>
    <el-card v-if="previewNodes" class="preview-card"><template #header>本次预计经过的节点</template><el-empty v-if="!previewNodes.length" description="所有节点条件均不满足，提交后将自动通过" :image-size="70" /><div v-for="node in previewNodes" :key="node.step" class="preview-node"><strong>{{ node.step }}. {{ node.name }}</strong><span>{{ node.type === 'OR' ? '或签' : '会签' }} · {{ node.approvers.map(p => p.name).join('、') }}</span></div></el-card>
  </main>
</template>
<style scoped>.start-page{max-width:760px}.start-page h1{font-size:25px;margin-bottom:8px}.form-card,.preview-card{margin-top:20px}.actions{display:flex;justify-content:flex-end;gap:8px}.preview-node{display:flex;justify-content:space-between;gap:12px;padding:14px 0;border-bottom:1px solid #edf0f4}.preview-node:last-child{border:0}.preview-node span{color:#7b8797;text-align:right}@media(max-width:600px){.preview-node{display:block}.preview-node span{display:block;text-align:left;margin-top:5px}}
</style>
