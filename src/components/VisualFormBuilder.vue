<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import type { Field } from '../types'

const props = defineProps<{ modelValue: Field[]; title?: string }>()
const emit = defineEmits<{ 'update:modelValue': [fields: Field[]] }>()
const selected = ref(0)
const dragging = ref(-1)
const palette = [
  { type: 'string', label: '单行输入', icon: 'T' }, { type: 'textarea', label: '多行输入', icon: '≡' },
  { type: 'number', label: '数字', icon: '123' }, { type: 'radio', label: '单选', icon: '◉' },
  { type: 'multi_select', label: '多选', icon: '☑' }, { type: 'select', label: '下拉选项', icon: '⌄' },
  { type: 'date', label: '日期', icon: '▦' }, { type: 'boolean', label: '开关', icon: '○' },
  { type: 'attachment', label: '附件', icon: '♧' },
] as const
const current = computed(() => props.modelValue[selected.value])
const optionsDraft = ref('')
watch(() => current.value?.name, () => { optionsDraft.value = current.value?.options?.join('\n') || '' }, { immediate: true })
watch(() => props.modelValue.length, length => { if (selected.value >= length) selected.value = Math.max(0, length - 1) })
function change(index: number, value: Field) { emit('update:modelValue', props.modelValue.map((field, i) => i === index ? value : field)) }
function patchField(patch: Partial<Field>) { if (current.value) change(selected.value, { ...current.value, ...patch }) }
function add(type: Field['type'], index = props.modelValue.length) {
  if (props.modelValue.length >= 50) { ElMessage.warning('最多 50 个字段'); return }
  const label = palette.find(item => item.type === type)?.label || '新字段'
  let number = props.modelValue.length + 1
  while (props.modelValue.some(field => field.name === `field_${number}`)) number++
  const field: Field = { name: `field_${number}`, label, type, required: false }
  if (['radio', 'multi_select', 'select'].includes(type)) field.options = ['选项一', '选项二']
  if (type === 'attachment') { field.max_files = 3; field.max_size_mb = 10 }
  const fields = [...props.modelValue]; fields.splice(index, 0, field)
  emit('update:modelValue', fields)
  selected.value = index
}
function remove(index: number) { emit('update:modelValue', props.modelValue.filter((_, i) => i !== index)); selected.value = Math.max(0, Math.min(selected.value, props.modelValue.length - 2)) }
function move(from: number, to: number) {
  if (from < 0 || to < 0 || to >= props.modelValue.length || from === to) return
  const fields = [...props.modelValue]
  fields.splice(to, 0, ...fields.splice(from, 1))
  emit('update:modelValue', fields)
  selected.value = to
}
function duplicate(index: number) {
  if (props.modelValue.length >= 50) return
  const original = props.modelValue[index]
  let n = 1
  while (props.modelValue.some(f => f.name === `${original.name}_${n}`)) n++
  const copy = { ...original, name: `${original.name}_${n}`, label: `${original.label}（副本）`, options: original.options ? [...original.options] : undefined }
  const fields = [...props.modelValue]; fields.splice(index + 1, 0, copy)
  emit('update:modelValue', fields); selected.value = index + 1
}
function drop(event: DragEvent, index: number) {
  event.preventDefault()
  const type = event.dataTransfer?.getData('application/x-approval-field') as Field['type'] | undefined
  if (type && palette.some(p => p.type === type)) { add(type, Math.min(index, props.modelValue.length)); return }
  if (dragging.value >= 0) move(dragging.value, index)
  dragging.value = -1
}
function updateOptions(text: string) { optionsDraft.value = text; patchField({ options: text.split('\n').map(item => item.trim()).filter(Boolean) }) }
function typeLabel(type: Field['type']) { return palette.find(item => item.type === type)?.label || type }
</script>

<template>
  <div class="visual-builder">
    <aside class="component-palette"><h3>组件库</h3><p>点击添加，或拖入表单</p><button v-for="item in palette" :key="item.type" type="button" draggable="true" @dragstart="$event.dataTransfer?.setData('application/x-approval-field', item.type)" @click="add(item.type)"><span class="palette-icon">{{ item.icon }}</span>{{ item.label }}<span class="palette-plus">＋</span></button></aside>
    <section class="form-canvas" @dragover.prevent @drop="drop($event, modelValue.length)"><div class="canvas-heading"><h3>{{ title || '申请表单' }}</h3><p>选择字段后，在右侧设置属性；拖动字段可调整顺序。</p></div>
      <div v-if="!modelValue.length" class="empty-canvas">从左侧选择组件，开始设计表单</div>
      <div v-for="(field, index) in modelValue" :key="field.name + index" class="canvas-field" :class="{ selected: selected === index }" draggable="true" @dragstart="dragging = index" @dragend="dragging = -1" @dragover.prevent @drop.stop="drop($event, index)" @click="selected = index">
        <div class="drag-grip" title="拖动排序">⋮⋮</div><div class="field-preview"><label><span v-if="field.required" class="required">*</span>{{ field.label }}<small>{{ typeLabel(field.type) }}</small></label>
          <div v-if="field.type === 'radio' || field.type === 'multi_select'" class="choice-preview"><span v-for="option in (field.options || []).slice(0, 5)" :key="option"><i :class="field.type === 'radio' ? 'radio-dot' : 'checkbox-dot'" />{{ option }}</span></div>
          <div v-else-if="field.type === 'boolean'" class="switch-preview" />
          <div v-else-if="field.type === 'attachment'" class="upload-preview">＋ 选择附件 <small>最多 {{ field.max_files || 3 }} 个，单个 {{ field.max_size_mb || 10 }} MB</small></div>
          <div v-else class="input-preview" :class="{ multiline: field.type === 'textarea' }">{{ field.type === 'date' ? '请选择日期' : field.type === 'select' ? '请选择' : `请输入${field.label}` }}</div>
        </div><div class="field-tools"><button type="button" title="复制" @click.stop="duplicate(index)">⧉</button><button type="button" title="删除" @click.stop="remove(index)">×</button></div>
      </div>
      <button type="button" class="canvas-add" @click="add('string')">＋ 添加组件</button>
    </section>
    <aside class="property-panel"><h3>组件属性</h3><template v-if="current"><div class="selected-type">{{ typeLabel(current.type) }} · 第 {{ selected + 1 }} 项</div><el-form label-position="top"><el-form-item label="字段标题"><el-input :model-value="current.label" maxlength="100" @update:model-value="patchField({ label: $event })" /></el-form-item><el-form-item label="字段标识"><el-input :model-value="current.name" maxlength="50" @update:model-value="patchField({ name: $event })" /><small>英文开头，仅字母、数字、下划线</small></el-form-item><el-form-item label="是否必填"><el-switch :model-value="current.required" @update:model-value="patchField({ required: $event })" /></el-form-item><el-form-item v-if="['radio','multi_select','select'].includes(current.type)" label="选项（每行一个）"><el-input :model-value="optionsDraft" type="textarea" :rows="6" @update:model-value="updateOptions" /></el-form-item><template v-if="current.type === 'attachment'"><el-form-item label="最多上传文件数"><el-input-number :model-value="current.max_files || 3" :min="1" :max="10" @update:model-value="patchField({ max_files: $event ?? 3 })" /></el-form-item><el-form-item label="单文件大小（MB）"><el-input-number :model-value="current.max_size_mb || 10" :min="1" :max="10" @update:model-value="patchField({ max_size_mb: $event ?? 10 })" /></el-form-item></template></el-form><div class="property-order"><el-button size="small" :disabled="selected === 0" @click="move(selected, selected - 1)">上移</el-button><el-button size="small" :disabled="selected === modelValue.length - 1" @click="move(selected, selected + 1)">下移</el-button></div></template><p v-else class="muted">选择表单中的字段进行配置</p></aside>
  </div>
</template>

<style scoped>
.visual-builder{display:grid;grid-template-columns:190px minmax(280px,1fr) 230px;gap:14px;align-items:start}.component-palette,.form-canvas,.property-panel{background:#fff;border:1px solid #e2e8f0;border-radius:9px;min-width:0}.component-palette,.property-panel{padding:18px}.visual-builder h3{font-size:15px;margin:0;font-weight:700}.component-palette p,.canvas-heading p,.property-panel small{font-size:12px;color:#8290a2;margin:6px 0 15px;line-height:1.5}.component-palette button{display:flex;align-items:center;gap:10px;width:100%;padding:10px 9px;margin-top:6px;background:#fff;border:1px solid #e1e7ef;border-radius:6px;text-align:left;color:#34455d;cursor:grab;font-size:13px}.component-palette button:hover{border-color:#409eff;background:#f4f9ff}.palette-icon{width:22px;text-align:center;color:#2875ce;font-size:14px;font-weight:700}.palette-plus{margin-left:auto;color:#a6b1c0}.form-canvas{padding:22px;min-height:530px}.canvas-heading{padding:4px 4px 18px;border-bottom:1px solid #edf0f4}.canvas-heading h3{font-size:20px}.canvas-heading p{margin-bottom:0}.empty-canvas{padding:70px 12px;text-align:center;color:#9aa8b8}.canvas-field{position:relative;display:flex;gap:10px;border:1px solid transparent;border-radius:6px;padding:14px 10px;margin-top:8px;cursor:pointer}.canvas-field:hover{border-color:#b9d4f4}.canvas-field.selected{border-color:#3387ed;background:#f4f9ff}.drag-grip{color:#9badbf;align-self:center;font-size:15px;cursor:grab}.field-preview{flex:1;min-width:0}.field-preview label{display:block;color:#26364a;font-size:13px;font-weight:650;margin-bottom:10px}.field-preview label small{font-size:11px;color:#9aa8b8;margin-left:8px;font-weight:400}.required{color:#e15555;margin-right:4px}.input-preview{height:34px;border:1px solid #dce3eb;background:#fff;border-radius:4px;padding:8px 10px;color:#a3adba;font-size:12px}.input-preview.multiline{height:65px}.choice-preview{display:flex;flex-wrap:wrap;gap:12px;font-size:12px;color:#526174}.choice-preview span{display:inline-flex;align-items:center;gap:5px}.radio-dot,.checkbox-dot{width:14px;height:14px;border:1px solid #b5c1cf;display:inline-block;background:#fff}.radio-dot{border-radius:50%}.checkbox-dot{border-radius:3px}.switch-preview{width:35px;height:19px;border-radius:20px;background:#d6e0ea}.upload-preview{border:1px dashed #bbcae0;color:#4381c8;padding:12px;font-size:12px;background:#fff}.upload-preview small{display:block;color:#9aa8b8;margin-top:6px}.field-tools{display:flex;align-self:flex-start}.field-tools button{border:0;background:transparent;color:#738399;cursor:pointer;font-size:16px}.field-tools button:hover{color:#da5151}.canvas-add{width:100%;border:1px dashed #c3d4e8;background:#fff;color:#2e7dce;padding:10px;margin-top:15px;cursor:pointer}.selected-type{background:#f1f6fd;color:#2777ce;font-size:12px;padding:9px;margin:15px -18px}.property-panel :deep(.el-form-item){margin-bottom:16px}.property-panel :deep(.el-form-item__label){font-size:12px;font-weight:600}.property-order{display:flex;gap:8px}
@media(max-width:1100px){.visual-builder{grid-template-columns:150px minmax(0,1fr)}.property-panel{grid-column:1/-1}.property-panel :deep(.el-form){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 16px}}@media(max-width:1000px){.visual-builder{grid-template-columns:1fr}.component-palette{display:flex;flex-wrap:wrap;gap:5px}.component-palette h3,.component-palette p{width:100%}.component-palette button{width:auto;margin:0}.palette-plus{display:none}.property-panel{grid-column:auto}.property-panel :deep(.el-form){display:block}.form-canvas{min-height:340px;padding:14px}}
</style>
