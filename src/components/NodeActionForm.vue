<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'
import type { AttachmentMeta, Field } from '../types'

const props = defineProps<{ fields: Field[]; quickToken: string }>()
const values = reactive<Record<string, unknown>>({})
const uploads = reactive<Record<string, AttachmentMeta[]>>({})
const uploading = ref(false)
watch(() => props.fields, fields => { for (const field of fields) { values[field.name] = field.type === 'multi_select' ? [] : field.type === 'boolean' ? false : null; if (field.type === 'attachment') uploads[field.name] = [] } }, { immediate: true })
async function upload(field: Field, event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files || []); input.value = ''
  if ((uploads[field.name]?.length || 0) + files.length > (field.max_files || 3)) { ElMessage.warning(`最多上传 ${field.max_files || 3} 个附件`); return }
  uploading.value = true
  try { for (const file of files) { if (!file.size || file.size > (field.max_size_mb || 10) * 1024 * 1024) { ElMessage.warning(`${file.name} 超出大小限制`); continue }; const saved = await approvalApi.uploadAttachment(file, props.quickToken); uploads[field.name].push(saved) } }
  catch (e) { ElMessage.error(String(e)) } finally { uploading.value = false }
}
function collect(): Record<string, unknown> {
  if (uploading.value) throw new Error('附件正在上传，请稍候')
  const data: Record<string, unknown> = {}
  for (const field of props.fields) {
    if (field.type === 'attachment') { const ids = (uploads[field.name] || []).map(file => file.id); if (field.required && !ids.length) throw new Error(`请上传${field.label}`); if (ids.length) data[field.name] = ids; continue }
    const value = values[field.name]
    if (field.type === 'multi_select') { const selected = Array.isArray(value) ? value : []; if (field.required && !selected.length) throw new Error(`请选择${field.label}`); if (selected.length) data[field.name] = selected; continue }
    if (value === null || value === undefined || value === '') { if (field.required) throw new Error(`请填写${field.label}`); continue }
    if (field.type === 'number') { const n = Number(value); if (!Number.isFinite(n)) throw new Error(`${field.label}必须是数字`); data[field.name] = n }
    else data[field.name] = value
  }
  return data
}
defineExpose({ collect })
</script>

<template><el-form label-position="top" class="node-action-form"><el-form-item v-for="field in fields" :key="field.name" :label="field.label" :required="field.required">
  <el-switch v-if="field.type === 'boolean'" v-model="values[field.name]" />
  <el-input-number v-else-if="field.type === 'number'" v-model="values[field.name]" :controls="false" style="width:100%" />
  <el-radio-group v-else-if="field.type === 'radio'" v-model="values[field.name]"><el-radio v-for="option in field.options" :key="option" :value="option">{{ option }}</el-radio></el-radio-group>
  <el-select v-else-if="field.type === 'select' || field.type === 'multi_select'" v-model="values[field.name]" :multiple="field.type === 'multi_select'" clearable placeholder="请选择" style="width:100%"><el-option v-for="option in field.options" :key="option" :label="option" :value="option" /></el-select>
  <input v-else-if="field.type === 'date'" v-model="values[field.name]" type="date" class="node-date" />
  <el-input v-else-if="field.type === 'textarea'" v-model="values[field.name]" type="textarea" :rows="3" />
  <div v-else-if="field.type === 'attachment'" class="node-upload"><label><input type="file" multiple :disabled="uploading" @change="upload(field, $event)" />＋ 选择附件</label><small>最多 {{ field.max_files }} 个，单个 {{ field.max_size_mb }} MB</small><div v-for="file in uploads[field.name]" :key="file.id">{{ file.filename }}</div></div>
  <el-input v-else v-model="values[field.name]" />
</el-form-item></el-form></template>

<style scoped>.node-action-form{margin:10px 0 16px}.node-date{width:100%;height:32px;border:1px solid #dcdfe6;border-radius:4px;padding:0 10px;font:inherit}.node-upload label{display:inline-block;border:1px dashed #a9c6e8;border-radius:5px;padding:9px 13px;color:#2877ca;cursor:pointer}.node-upload input{display:none}.node-upload small{display:block;color:#8a98a8;margin:6px 0}.node-upload div{font-size:12px;color:#52667a;margin:4px 0}</style>
