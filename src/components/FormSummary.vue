<script setup lang="ts">
import { computed } from 'vue'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'
import type { AttachmentMeta, Field } from '../types'

const props = defineProps<{ formData: Record<string, unknown>; fields: Field[]; attachments: AttachmentMeta[]; quickToken?: string }>()
const rows = computed(() => {
  const known = props.fields.filter(f => Object.prototype.hasOwnProperty.call(props.formData, f.name)).map(f => ({ name: f.name, field: f }))
  const other = Object.keys(props.formData).filter(name => !props.fields.some(f => f.name === name)).map(name => ({ name, field: undefined }))
  return [...known, ...other]
})
const attachmentsById = computed(() => new Map(props.attachments.map(file => [file.id, file])))
function attachmentList(value: unknown): AttachmentMeta[] {
  if (!Array.isArray(value)) return []
  return value.map(id => attachmentsById.value.get(String(id))).filter((file): file is AttachmentMeta => Boolean(file))
}
function display(value: unknown, field?: Field) {
  if (value === null || value === undefined || value === '') return '—'
  if (field?.type === 'boolean') return value === true ? '是' : '否'
  if (Array.isArray(value)) return value.join('、') || '—'
  if (typeof value === 'object') return JSON.stringify(value)
  return String(value)
}
async function download(file: AttachmentMeta) {
  try { await approvalApi.downloadAttachment(file.id, file.filename, props.quickToken) }
  catch (e) { ElMessage.error(String(e)) }
}
</script>
<template>
  <div class="form-summary"><p v-if="!rows.length" class="muted">暂无表单摘要</p><div v-for="row in rows" :key="row.name" class="field-row"><span>{{ row.field?.label || row.name }}</span><div class="field-value"><template v-if="row.field?.type === 'attachment'"><button v-for="file in attachmentList(formData[row.name])" :key="file.id" type="button" class="attachment-link" @click="download(file)">↓ {{ file.filename }} <small>({{ (file.size_bytes / 1024 / 1024).toFixed(2) }} MB)</small></button><span v-if="!attachmentList(formData[row.name]).length">—</span></template><strong v-else>{{ display(formData[row.name], row.field) }}</strong></div></div></div>
</template>
<style scoped>
.field-row{display:flex;justify-content:space-between;gap:16px;border-top:1px solid #f0f2f5;padding:12px 0;font-size:14px}.field-row>span{color:#7d8998;flex:none}.field-value{text-align:right;min-width:0;overflow-wrap:anywhere}.field-value strong{font-weight:500;white-space:pre-wrap}.attachment-link{display:block;border:0;background:transparent;color:#2879ce;text-decoration:underline;text-align:right;cursor:pointer;padding:3px 0;overflow-wrap:anywhere}.attachment-link small{color:#7b8797}@media(max-width:480px){.field-row{display:block}.field-value{text-align:left;margin-top:5px}.attachment-link{text-align:left}}
</style>
