<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { approvalApi } from '../api'
import type { Condition, Field, Node, Template } from '../types'

const templates = ref<Template[]>([])
const loading = ref(false)
const activeTab = ref('form')
const draft = reactive<Template>({ id: 0, name: '', biz_type: 'EXPENSE', priority: 0, form_schema: [], nodes: [], is_active: true })
const fieldDrawer = ref(false)
const fieldIndex = ref(-1)
const fieldDraft = reactive<Field>({ name: '', label: '', type: 'string', required: false })
const optionsText = ref('')
const nodeDrawer = ref(false)
const nodeIndex = ref(-1)
const nodeDraft = reactive<Node>({ step: 1, name: '', type: 'OR', approver_type: 'USER', targets: [], condition_logic: 'AND', conditions: [] })
const targetText = ref('')
const conditional = ref(false)
const conditionRows = ref<Array<{ field: string; op: string; value: string }>>([])
const fieldTypes: Array<{ value: Field['type']; label: string }> = [
  { value: 'string', label: '单行文本' }, { value: 'textarea', label: '多行文本' },
  { value: 'number', label: '数字 / 金额' }, { value: 'select', label: '下拉选项' },
  { value: 'date', label: '日期' }, { value: 'boolean', label: '是 / 否' },
  { value: 'attachment', label: '附件上传' },
]
const conditionFields = computed(() => draft.form_schema.filter(f => f.type !== 'attachment'))
const fieldFor = (name: string) => draft.form_schema.find(f => f.name === name)
const fieldLabel = (name: string) => fieldFor(name)?.label || name
const typeLabel = (type: Field['type']) => fieldTypes.find(t => t.value === type)?.label || type
const operatorsFor = (name: string) => fieldFor(name)?.type === 'number' ? ['==', '!=', '>', '>=', '<', '<=', 'in'] : ['==', '!=', 'in']
const conditionText = (node: Node) => node.conditions.length
  ? node.conditions.map(c => `${fieldLabel(c.field)} ${c.op} ${Array.isArray(c.value) ? c.value.join('、') : c.value}`).join(node.condition_logic === 'AND' ? ' 且 ' : ' 或 ')
  : '始终进入'

async function loadTemplates() {
  try {
    templates.value = await approvalApi.templates()
    if (!draft.id && templates.value.length) await selectTemplate(templates.value[0])
  } catch (e) { ElMessage.error(String(e)) }
}
onMounted(loadTemplates)
function newTemplate() {
  Object.assign(draft, { id: 0, name: '', biz_type: '', priority: 0, form_schema: [], nodes: [], is_active: true })
  activeTab.value = 'form'
}
async function selectTemplate(template: Template) {
  Object.assign(draft, JSON.parse(JSON.stringify(template)) as Template)
  draft.form_schema ||= []
  activeTab.value = 'form'
  if (!draft.form_schema.length) {
    const id = draft.id
    try {
      const fields = await approvalApi.fields(draft.biz_type)
      if (draft.id === id && !draft.form_schema.length) draft.form_schema = fields
    } catch { /* A legacy template may have no registered fields. */ }
  }
}
function addField() {
  fieldIndex.value = -1
  Object.assign(fieldDraft, { name: '', label: '', type: 'string', required: false, options: undefined, max_files: undefined, max_size_mb: undefined })
  optionsText.value = ''
  fieldDrawer.value = true
}
function editField(index: number) {
  fieldIndex.value = index
  Object.assign(fieldDraft, JSON.parse(JSON.stringify(draft.form_schema[index])) as Field)
  optionsText.value = fieldDraft.options?.join('\n') || ''
  fieldDrawer.value = true
}
function saveField() {
  const name = fieldDraft.name.trim()
  const label = fieldDraft.label.trim()
  if (!/^[a-zA-Z][a-zA-Z0-9_]{0,49}$/.test(name) || !label || label.length > 100 || draft.form_schema.some((f, i) => i !== fieldIndex.value && f.name === name)) {
    ElMessage.warning('请填写唯一的英文字段标识和字段名称')
    return
  }
  const saved: Field = { name, label, type: fieldDraft.type, required: fieldDraft.required }
  if (saved.type === 'select') {
    saved.options = optionsText.value.split(/[\n,，]/).map(x => x.trim()).filter(Boolean)
    if (!saved.options.length || saved.options.length > 50 || new Set(saved.options).size !== saved.options.length) {
      ElMessage.warning('请填写 1–50 个不重复选项')
      return
    }
  }
  if (saved.type === 'attachment') {
    saved.max_files = Number(fieldDraft.max_files || 3)
    saved.max_size_mb = Number(fieldDraft.max_size_mb || 10)
    if (!Number.isInteger(saved.max_files) || saved.max_files < 1 || saved.max_files > 10 || !Number.isInteger(saved.max_size_mb) || saved.max_size_mb < 1 || saved.max_size_mb > 10) {
      ElMessage.warning('附件上限须为 1–10 个，每个文件为 1–10 MB')
      return
    }
  }
  if (fieldIndex.value < 0) draft.form_schema.push(saved)
  else {
    const previous = draft.form_schema[fieldIndex.value].name
    draft.form_schema[fieldIndex.value] = saved
    if (previous !== name) draft.nodes.forEach(n => n.conditions.forEach(c => { if (c.field === previous) c.field = name }))
  }
  fieldDrawer.value = false
}
function moveField(index: number, offset: number) {
  const to = index + offset
  if (to < 0 || to >= draft.form_schema.length) return
  ;[draft.form_schema[index], draft.form_schema[to]] = [draft.form_schema[to], draft.form_schema[index]]
}
async function removeField(index: number) {
  const name = draft.form_schema[index].name
  if (draft.nodes.some(n => n.conditions.some(c => c.field === name))) {
    ElMessage.warning('该字段正在用于流程条件，请先修改相关节点')
    return
  }
  try { await ElMessageBox.confirm('删除该表单字段？', '确认删除'); draft.form_schema.splice(index, 1) } catch { /* canceled */ }
}
function addNode() {
  nodeIndex.value = -1
  Object.assign(nodeDraft, { step: draft.nodes.length + 1, name: '', type: 'OR', approver_type: 'USER', targets: [], condition_logic: 'AND', conditions: [] })
  targetText.value = ''
  conditional.value = false
  conditionRows.value = []
  nodeDrawer.value = true
}
function editNode(index: number) {
  nodeIndex.value = index
  Object.assign(nodeDraft, JSON.parse(JSON.stringify(draft.nodes[index])) as Node)
  targetText.value = nodeDraft.targets.join(', ')
  conditional.value = nodeDraft.conditions.length > 0
  conditionRows.value = nodeDraft.conditions.map(c => ({ field: c.field, op: c.op, value: Array.isArray(c.value) ? c.value.join(', ') : String(c.value) }))
  nodeDrawer.value = true
}
function renumber() { draft.nodes.forEach((n, i) => { n.step = i + 1 }) }
function moveNode(index: number, offset: number) {
  const to = index + offset
  if (to < 0 || to >= draft.nodes.length) return
  ;[draft.nodes[index], draft.nodes[to]] = [draft.nodes[to], draft.nodes[index]]
  renumber()
}
async function removeNode(index: number) {
  try { await ElMessageBox.confirm('删除这个审批节点？', '确认删除'); draft.nodes.splice(index, 1); renumber() } catch { /* canceled */ }
}
function parseCondition(row: { field: string; op: string; value: string }): Condition {
  const type = fieldFor(row.field)?.type
  const parseOne = (raw: string): string | number | boolean => type === 'number' ? Number(raw.trim()) : type === 'boolean' ? raw.trim() === 'true' : raw.trim()
  const value = row.op === 'in' ? row.value.split(/[,，]/).map(parseOne) : parseOne(row.value)
  return { field: row.field, op: row.op, value }
}
function saveNode() {
  const targets = targetText.value.split(/[,，]/).map(x => x.trim()).filter(Boolean).map(x => nodeDraft.approver_type === 'USER' ? Number(x) : x)
  if (!nodeDraft.name.trim() || !targets.length || targets.some(x => typeof x === 'number' && (!Number.isSafeInteger(x) || x <= 0))) {
    ElMessage.warning('请填写节点名称和有效审批人')
    return
  }
  if (conditional.value && (!conditionRows.value.length || conditionRows.value.some(r => !r.field || !operatorsFor(r.field).includes(r.op) || !r.value.trim()))) {
    ElMessage.warning('请填写完整的分支条件')
    return
  }
  const conditions = conditional.value ? conditionRows.value.map(parseCondition) : []
  if (conditions.some(c => typeof c.value === 'number' && !Number.isFinite(c.value) || Array.isArray(c.value) && c.value.some(v => typeof v === 'number' && !Number.isFinite(v)))) {
    ElMessage.warning('阈值必须是有效数字')
    return
  }
  const saved: Node = { step: nodeIndex.value < 0 ? draft.nodes.length + 1 : nodeIndex.value + 1, name: nodeDraft.name.trim(), type: nodeDraft.type, approver_type: nodeDraft.approver_type, targets, condition_logic: nodeDraft.condition_logic, conditions }
  if (nodeIndex.value < 0) draft.nodes.push(saved)
  else draft.nodes[nodeIndex.value] = saved
  renumber()
  nodeDrawer.value = false
}
async function saveTemplate() {
  if (!draft.name.trim() || !draft.biz_type.trim() || !draft.form_schema.length || !draft.nodes.length) {
    ElMessage.warning('请填写模板信息，并至少配置一个表单字段和审批节点')
    return
  }
  loading.value = true
  try {
    const saved = await approvalApi.saveTemplate({ ...draft, id: draft.id || undefined })
    Object.assign(draft, saved)
    await loadTemplates()
    ElMessage.success('表单与流程已保存；新发起的审批会使用新版本')
  } catch (e) { ElMessage.error(String(e)) } finally { loading.value = false }
}
</script>

<template>
  <main class="page config-page">
    <header class="page-title"><div><p class="eyebrow">WORKFLOW BUILDER</p><h1>审批设计台</h1><p class="muted">先定义表单，再把字段值作为流程节点的进入条件。保存后仅影响新发起的审批。</p></div><el-button type="primary" @click="newTemplate">新建模板</el-button></header>
    <div class="config-grid">
      <el-card class="template-list"><template #header>流程模板</template><el-empty v-if="!templates.length" description="暂无模板" :image-size="80" /><button v-for="t in templates" :key="t.id" class="template-item" :class="{ selected: t.id === draft.id }" @click="selectTemplate(t)"><strong>{{ t.name }}</strong><small>{{ t.biz_type }} · 优先级 {{ t.priority }} · {{ t.is_active ? '启用' : '停用' }}</small><small>{{ t.form_schema?.length || 0 }} 个字段 · {{ t.nodes.length }} 个节点</small></button></el-card>
      <div class="editor">
        <el-card class="base-card"><el-form label-position="top" class="base-form"><el-form-item label="模板名称"><el-input v-model="draft.name" maxlength="100" placeholder="例如：采购审批" /></el-form-item><el-form-item label="业务类型标识"><el-input v-model="draft.biz_type" maxlength="50" placeholder="例如：PURCHASE" /></el-form-item><el-form-item label="匹配优先级"><el-input-number v-model="draft.priority" :min="-1000" :max="1000" /></el-form-item><el-form-item label="启用模板"><el-switch v-model="draft.is_active" /></el-form-item></el-form></el-card>
        <el-tabs v-model="activeTab" class="design-tabs">
          <el-tab-pane name="form" label="① 表单设计">
            <section class="design-section"><div class="section-head"><div><h2>表单字段</h2><p class="muted">字段标识用于条件判断；数字字段可设置金额等阈值。</p></div><el-button type="primary" plain @click="addField">添加字段</el-button></div>
              <el-empty v-if="!draft.form_schema.length" description="添加第一个表单字段" :image-size="80" />
              <div v-for="(field, i) in draft.form_schema" :key="field.name" class="field-card"><div class="field-icon">{{ i + 1 }}</div><div class="field-copy"><strong>{{ field.label }} <el-tag v-if="field.required" size="small" type="danger">必填</el-tag></strong><small>{{ field.name }} · {{ typeLabel(field.type) }}<span v-if="field.type === 'attachment'"> · 最多 {{ field.max_files }} 个，每个 {{ field.max_size_mb }} MB</span><span v-if="field.type === 'select'"> · {{ field.options?.join('、') }}</span></small></div><div class="card-actions"><el-button size="small" @click="editField(i)">配置</el-button><el-button size="small" :disabled="i === 0" @click="moveField(i, -1)">↑</el-button><el-button size="small" :disabled="i === draft.form_schema.length - 1" @click="moveField(i, 1)">↓</el-button><el-button size="small" type="danger" text @click="removeField(i)">删除</el-button></div></div>
            </section>
          </el-tab-pane>
          <el-tab-pane name="flow" label="② 流程设计">
            <section class="design-section"><div class="section-head"><div><h2>审批流程</h2><p class="muted">按顺序执行；条件满足进入节点，不满足则跳过。支持或签与会签。</p></div><el-button type="primary" plain @click="addNode">添加节点</el-button></div>
              <el-empty v-if="!draft.nodes.length" description="添加第一个审批节点" :image-size="80" />
              <template v-for="(node, i) in draft.nodes" :key="i"><div class="node-card"><div class="node-number">{{ i + 1 }}</div><div class="node-copy"><strong>{{ node.name }}</strong><small>{{ node.type === 'OR' ? '或签 · 一人同意' : '会签 · 全员同意' }} · {{ node.approver_type === 'ROLE' ? '角色' : '指定用户' }} {{ node.targets.join('、') }}</small><div class="branch"><span>条件分支</span><b>{{ conditionText(node) }}</b><small>{{ node.conditions.length ? '满足 → 进入本节点　不满足 → 跳过本节点' : '所有申请均进入本节点' }}</small></div></div><div class="card-actions"><el-button size="small" @click="editNode(i)">配置节点</el-button><el-button size="small" :disabled="i === 0" @click="moveNode(i, -1)">↑</el-button><el-button size="small" :disabled="i === draft.nodes.length - 1" @click="moveNode(i, 1)">↓</el-button><el-button size="small" type="danger" text @click="removeNode(i)">删除</el-button></div></div><div v-if="i < draft.nodes.length - 1" class="step-arrow">↓</div></template>
            </section>
          </el-tab-pane>
        </el-tabs>
        <div class="save-bar"><span class="muted">{{ draft.form_schema.length }} 个表单字段 · {{ draft.nodes.length }} 个审批节点</span><el-button type="primary" size="large" :loading="loading" @click="saveTemplate">保存表单与流程</el-button></div>
      </div>
    </div>
    <el-drawer v-model="fieldDrawer" :title="fieldIndex < 0 ? '添加表单字段' : '配置表单字段'" size="min(520px, 100%)"><el-form label-position="top"><el-form-item label="字段名称"><el-input v-model="fieldDraft.label" maxlength="100" placeholder="例如：申请金额" /></el-form-item><el-form-item label="字段标识"><el-input v-model="fieldDraft.name" maxlength="50" placeholder="例如：amount" /><div class="hint">英文开头，只能使用字母、数字和下划线；条件规则会引用它。</div></el-form-item><el-form-item label="字段类型"><el-select v-model="fieldDraft.type" style="width:100%"><el-option v-for="type in fieldTypes" :key="type.value" :label="type.label" :value="type.value" /></el-select></el-form-item><el-form-item v-if="fieldDraft.type === 'select'" label="选项（每行一个）"><el-input v-model="optionsText" type="textarea" :rows="5" placeholder="硬件采购&#10;差旅报销&#10;服务合同" /></el-form-item><template v-if="fieldDraft.type === 'attachment'"><el-form-item label="最多上传文件数"><el-input-number v-model="fieldDraft.max_files" :min="1" :max="10" /></el-form-item><el-form-item label="单文件大小上限（MB）"><el-input-number v-model="fieldDraft.max_size_mb" :min="1" :max="10" /></el-form-item></template><el-form-item label="是否必填"><el-switch v-model="fieldDraft.required" /></el-form-item></el-form><template #footer><el-button @click="fieldDrawer = false">取消</el-button><el-button type="primary" @click="saveField">确定</el-button></template></el-drawer>
    <el-drawer v-model="nodeDrawer" :title="nodeIndex < 0 ? '添加审批节点' : '配置审批节点'" size="min(620px, 100%)"><el-form label-position="top"><el-form-item label="节点名称"><el-input v-model="nodeDraft.name" maxlength="100" placeholder="例如：财务终审" /></el-form-item><el-form-item label="审批方式"><el-radio-group v-model="nodeDraft.type"><el-radio-button value="OR">或签 · 一人同意</el-radio-button><el-radio-button value="AND">会签 · 全员同意</el-radio-button></el-radio-group></el-form-item><el-form-item label="审批人类型"><el-radio-group v-model="nodeDraft.approver_type"><el-radio-button value="USER">指定用户</el-radio-button><el-radio-button value="ROLE">角色</el-radio-button></el-radio-group></el-form-item><el-form-item :label="nodeDraft.approver_type === 'USER' ? '用户 ID（逗号分隔）' : '角色标识（逗号分隔）'"><el-input v-model="targetText" placeholder="例如：1001, 1002" /></el-form-item><el-divider>条件分支</el-divider><el-form-item label="进入条件"><el-switch v-model="conditional" active-text="按表单值判断" inactive-text="始终进入" /></el-form-item><template v-if="conditional"><el-form-item label="多个条件的关系"><el-radio-group v-model="nodeDraft.condition_logic"><el-radio-button value="AND">满足全部</el-radio-button><el-radio-button value="OR">满足任一</el-radio-button></el-radio-group></el-form-item><div v-for="(row, i) in conditionRows" :key="i" class="condition-row"><el-select v-model="row.field" placeholder="表单字段" @change="row.op = '=='; row.value = ''"><el-option v-for="field in conditionFields" :key="field.name" :label="field.label" :value="field.name" /></el-select><el-select v-model="row.op" placeholder="比较"><el-option v-for="op in operatorsFor(row.field)" :key="op" :label="op" :value="op" /></el-select><el-select v-if="fieldFor(row.field)?.type === 'boolean' && row.op !== 'in'" v-model="row.value" placeholder="条件值"><el-option label="是" value="true" /><el-option label="否" value="false" /></el-select><el-select v-else-if="fieldFor(row.field)?.type === 'select' && row.op !== 'in'" v-model="row.value" placeholder="条件值"><el-option v-for="option in fieldFor(row.field)?.options" :key="option" :label="option" :value="option" /></el-select><el-input v-else v-model="row.value" :type="fieldFor(row.field)?.type === 'number' && row.op !== 'in' ? 'number' : 'text'" :placeholder="row.op === 'in' ? '多个值用逗号分隔' : fieldFor(row.field)?.type === 'number' ? '阈值，如 5000' : '比较值'" /><el-button type="danger" text @click="conditionRows.splice(i, 1)">删除</el-button></div><el-button plain @click="conditionRows.push({ field: '', op: '==', value: '' })">添加条件</el-button><p class="hint">例如：申请金额 ≥ 5000 时进入财务节点；低于 5000 时跳过该节点。</p></template></el-form><template #footer><el-button @click="nodeDrawer = false">取消</el-button><el-button type="primary" @click="saveNode">确定</el-button></template></el-drawer>
  </main>
</template>

<style scoped>
.page-title,.section-head{display:flex;justify-content:space-between;align-items:center;gap:16px}.page-title h1{margin:0;font-size:27px}.page-title p{margin:7px 0 0}.eyebrow{letter-spacing:.14em;color:#4386cd;font-size:11px;font-weight:700}.config-grid{display:grid;grid-template-columns:250px minmax(0,1fr);gap:20px;margin-top:24px}.template-list{align-self:start}.template-item{display:block;text-align:left;width:100%;padding:13px;background:#fff;border:1px solid #e7ebf1;border-radius:10px;margin-bottom:8px;cursor:pointer}.template-item.selected{border-color:#409eff;background:#f0f7ff}.template-item strong,.template-item small{display:block}.template-item small{color:#85909e;margin-top:5px}.editor{min-width:0}.base-form{display:grid;grid-template-columns:1fr 1fr;gap:0 20px}.design-tabs{margin-top:20px}.design-section{background:#fff;border:1px solid #e8edf2;border-radius:12px;padding:22px}.design-section h2{font-size:19px;margin:0}.design-section p{font-size:13px;margin:5px 0 0}.field-card,.node-card{display:flex;align-items:flex-start;gap:14px;padding:16px;border:1px solid #e5ebf2;border-radius:10px;margin-top:12px}.field-icon,.node-number{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#eaf3ff;color:#256cc2;flex:none;font-size:13px;font-weight:700}.field-copy,.node-copy{flex:1;min-width:0}.field-copy strong,.field-copy small,.node-copy strong,.node-copy small{display:block}.field-copy small,.node-copy small{color:#7b8797;margin-top:6px;overflow-wrap:anywhere}.field-copy .el-tag{margin-left:5px}.card-actions{display:flex;flex-wrap:wrap;justify-content:flex-end}.branch{margin-top:13px;border-left:3px solid #a6c9ec;background:#f5f9fe;border-radius:0 7px 7px 0;padding:10px 12px}.branch span{color:#3277bb;font-size:12px;margin-right:8px}.branch b{font-size:13px;font-weight:600;overflow-wrap:anywhere}.branch small{font-size:12px}.step-arrow{text-align:center;color:#6b9bd3;font-size:27px;line-height:30px}.save-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:20px 0}.condition-row{display:grid;grid-template-columns:minmax(130px,1fr) 85px minmax(145px,1.4fr) auto;gap:8px;margin-bottom:10px}.hint{font-size:12px;color:#8995a2;line-height:1.5;margin:6px 0}.config-page{padding-bottom:30px}
@media(max-width:900px){.config-grid{grid-template-columns:1fr}.template-list{max-height:230px;overflow:auto}.card-actions{width:100%;justify-content:flex-start}.field-card,.node-card{flex-wrap:wrap}}@media(max-width:600px){.base-form{grid-template-columns:1fr}.page-title{align-items:flex-start}.design-section{padding:16px}.condition-row{grid-template-columns:1fr 82px}.condition-row .el-input,.condition-row .el-select:nth-child(3){grid-column:1 / 2}.save-bar{align-items:stretch;flex-direction:column}}
</style>
