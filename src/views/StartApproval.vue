<script setup lang="ts">
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'
import type { AttachmentMeta, Field, FormDefinition, SnapshotNode } from '../types'

const router = useRouter()
const forms = ref<FormDefinition[]>([])
const bizType = ref('')
const form = computed(() => forms.value.find(item => item.biz_type === bizType.value) || null)
const fields = computed(() => form.value?.fields || [])
const bizId = ref(Date.now())
const title = ref('')
const values = reactive<Record<string, string | number | boolean | string[] | null>>({})
const uploads = reactive<Record<string, AttachmentMeta[]>>({})
const uploading = ref<string | null>(null)
const previewNodes = ref<SnapshotNode[] | null>(null)
const loading = ref(false)

async function loadForms() {
  try {
    forms.value = await approvalApi.forms()
    if (!forms.value.some(item => item.biz_type === bizType.value)) bizType.value = forms.value[0]?.biz_type || ''
  } catch (e) { ElMessage.error(String(e)) }
}
onMounted(loadForms)
watch(bizType, () => {
  previewNodes.value = null
  for (const key of Object.keys(values)) delete values[key]
  for (const key of Object.keys(uploads)) delete uploads[key]
  for (const field of fields.value) {
    if (field.type === 'boolean') values[field.name] = false
    else if (field.type === 'multi_select') values[field.name] = []
    else values[field.name] = null
    if (field.type === 'attachment') uploads[field.name] = []
  }
  if (form.value) title.value = form.value.name
})
function formData(): Record<string, unknown> {
  const data: Record<string, unknown> = {}
  for (const field of fields.value) {
    if (field.type === 'attachment') {
      const ids = (uploads[field.name] || []).map(item => item.id)
      if (field.required && !ids.length) throw new Error(`请上传${field.label}`)
      if (ids.length) data[field.name] = ids
      continue
    }
    const value = values[field.name]
    if (field.type === 'multi_select') {
      const choices = Array.isArray(value) ? value : []
      if (field.required && !choices.length) throw new Error(`请选择${field.label}`)
      if (choices.length) data[field.name] = choices
      continue
    }
    if (value === null || value === undefined || value === '') {
      if (field.required) throw new Error(`请填写${field.label}`)
      continue
    }
    if (field.type === 'number') {
      const number = Number(value)
      if (!Number.isFinite(number)) throw new Error(`${field.label}必须是有效数字`)
      data[field.name] = number
    } else { data[field.name] = value }
  }
  return data
}
async function uploadFiles(field: Field, event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || [])
  input.value = ''
  const list = uploads[field.name] ||= []
  const maxFiles = field.max_files || 3
  const maxSize = (field.max_size_mb || 10) * 1024 * 1024
  if (list.length + files.length > maxFiles) { ElMessage.warning(`${field.label}最多上传 ${maxFiles} 个文件`); return }
  const templateId = form.value?.template_id
  uploading.value = field.name
  try {
    for (const file of files) {
      if (file.size === 0 || file.size > maxSize) { ElMessage.warning(`${file.name}需小于 ${field.max_size_mb || 10} MB 且不能为空`); continue }
      const saved = await approvalApi.uploadAttachment(file)
      if (form.value?.template_id !== templateId) await approvalApi.deleteAttachment(saved.id)
      else list.push(saved)
    }
  } catch (e) { ElMessage.error(String(e)) } finally { uploading.value = null }
}
async function removeFile(field: Field, file: AttachmentMeta) {
  try {
    await approvalApi.deleteAttachment(file.id)
    uploads[field.name] = (uploads[field.name] || []).filter(item => item.id !== file.id)
  } catch (e) { ElMessage.error(String(e)) }
}
async function preview() {
  if (!form.value) return
  loading.value = true
  try { previewNodes.value = (await approvalApi.preview(form.value.biz_type, form.value.template_id, formData())).snapshot_nodes }
  catch (e) { ElMessage.error(String(e)) } finally { loading.value = false }
}
async function start() {
  if (!form.value || !Number.isSafeInteger(bizId.value) || bizId.value <= 0 || !title.value.trim()) { ElMessage.warning('请填写标题与正整数单据 ID'); return }
  loading.value = true
  try {
    const instance = await approvalApi.start({ template_id: form.value.template_id, biz_type: form.value.biz_type, biz_id: bizId.value, title: title.value.trim(), form_data: formData() })
    await router.push(`/approval/instances/${instance.id}`)
  } catch (e) { ElMessage.error(String(e)) } finally { loading.value = false }
}
</script>
<template>
  <main class="page start-page"><header><h1>发起审批</h1><p class="muted">表单由管理端配置；提交前可预览本次实际经过的审批节点。</p></header>
    <el-empty v-if="!forms.length" description="暂无启用的审批模板，请先到管理端配置" />
    <template v-else><el-card class="form-card"><el-form label-position="top"><div class="base-grid"><el-form-item label="业务类型 / 模板"><el-select v-model="bizType" style="width:100%"><el-option v-for="item in forms" :key="item.biz_type" :label="`${item.name} · ${item.biz_type}`" :value="item.biz_type" /></el-select></el-form-item><el-form-item label="单据 ID"><el-input-number v-model="bizId" :min="1" :max="9007199254740991" controls-position="right" /></el-form-item></div><el-form-item label="审批标题"><el-input v-model="title" maxlength="200" /></el-form-item><el-divider content-position="left">申请表单</el-divider>
      <el-form-item v-for="field in fields" :key="field.name" :label="field.label" :required="field.required" class="dynamic-field"><el-switch v-if="field.type === 'boolean'" v-model="values[field.name]" /><el-input-number v-else-if="field.type === 'number'" v-model="values[field.name]" :controls="false" style="width:100%" /><el-radio-group v-else-if="field.type === 'radio'" v-model="values[field.name]"><el-radio v-for="option in field.options" :key="option" :value="option">{{ option }}</el-radio></el-radio-group><el-select v-else-if="field.type === 'select' || field.type === 'multi_select'" v-model="values[field.name]" :multiple="field.type === 'multi_select'" clearable placeholder="请选择" style="width:100%"><el-option v-for="option in field.options" :key="option" :label="option" :value="option" /></el-select><input v-else-if="field.type === 'date'" v-model="values[field.name]" type="date" class="date-input" /><el-input v-else-if="field.type === 'textarea'" v-model="values[field.name]" type="textarea" :rows="4" /><div v-else-if="field.type === 'attachment'" class="upload-control"><label class="upload-button"><input type="file" multiple :disabled="uploading === field.name" @change="uploadFiles(field, $event)" /><span>{{ uploading === field.name ? '上传中…' : '选择附件' }}</span></label><small class="muted">最多 {{ field.max_files }} 个，每个不超过 {{ field.max_size_mb }} MB</small><div v-for="file in uploads[field.name]" :key="file.id" class="upload-file"><span>{{ file.filename }} · {{ (file.size_bytes / 1024 / 1024).toFixed(2) }} MB</span><el-button type="danger" text size="small" @click="removeFile(field, file)">移除</el-button></div></div><el-input v-else v-model="values[field.name]" /></el-form-item>
    </el-form><div class="actions"><el-button :loading="loading" @click="preview">预览流程</el-button><el-button type="primary" :loading="loading" @click="start">提交审批</el-button></div></el-card>
    <el-card v-if="previewNodes" class="preview-card"><template #header>本次实际执行节点</template><el-empty v-if="!previewNodes.length" description="条件均未命中，提交后会自动通过" :image-size="70" /><div v-for="node in previewNodes" :key="node.step" class="preview-node"><strong>{{ node.step }}. {{ node.name }}</strong><span>{{ node.type === 'OR' ? '或签' : '会签' }} · {{ node.approvers.map(p => p.name).join('、') }}</span></div></el-card></template>
  </main>
</template>
<style scoped>
.start-page{max-width:780px}.start-page h1{font-size:26px;margin:0 0 7px}.form-card,.preview-card{margin-top:20px}.base-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.actions{display:flex;justify-content:flex-end;gap:8px}.dynamic-field{margin-bottom:22px}.date-input{width:100%;height:32px;border:1px solid #dcdfe6;border-radius:4px;padding:0 10px;font:inherit;color:#303133}.upload-control{width:100%;border:1px dashed #bfd3e8;border-radius:9px;padding:14px}.upload-button{display:inline-flex;align-items:center;justify-content:center;padding:8px 14px;border:1px solid #409eff;border-radius:6px;color:#2879ce;cursor:pointer;margin-right:12px}.upload-button input{display:none}.upload-file{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:8px;padding:7px 10px;background:#f6f9fc;border-radius:6px;overflow-wrap:anywhere}.preview-node{display:flex;justify-content:space-between;gap:12px;padding:14px 0;border-bottom:1px solid #edf0f4}.preview-node:last-child{border:0}.preview-node span{color:#7b8797;text-align:right}@media(max-width:600px){.base-grid{grid-template-columns:1fr;gap:0}.preview-node{display:block}.preview-node span{display:block;text-align:left;margin-top:5px}.actions{justify-content:stretch}.actions .el-button{flex:1}}
</style>
