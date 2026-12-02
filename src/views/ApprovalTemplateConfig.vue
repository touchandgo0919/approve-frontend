<script setup lang="ts">
import { onMounted, reactive, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { approvalApi } from '../api'
import type { Condition, Field, Node, Template } from '../types'

const templates = ref<Template[]>([])
const fields = ref<Field[]>([])
const loading = ref(false)
const drawer = ref(false)
const editingIndex = ref(-1)
const draft = reactive<Template>({ id: 0, name: '', biz_type: 'EXPENSE', priority: 0, nodes: [], is_active: true })
const node = reactive<Node>({ step: 1, name: '', type: 'OR', approver_type: 'USER', targets: [], condition_logic: 'AND', conditions: [] })
const targetText = ref('')
const conditional = ref(false)
const rows = ref<Array<{ field: string; op: string; value: string }>>([])
const operators = ['==', '!=', '>', '>=', '<', '<=', 'in']
const fieldType = (name: string) => fields.value.find(f => f.name === name)?.type || 'string'
const filteredOperators = (name: string) => fieldType(name) === 'number' ? operators : ['==', '!=', 'in']

async function loadTemplates() { try { templates.value = await approvalApi.templates() } catch (e) { ElMessage.error(String(e)) } }
async function loadFields() { if (!draft.biz_type) return; try { fields.value = await approvalApi.fields(draft.biz_type) } catch { fields.value = [] } }
watch(() => draft.biz_type, loadFields)
onMounted(() => { void loadTemplates(); void loadFields() })
function newTemplate() { Object.assign(draft, { id: 0, name: '', biz_type: 'EXPENSE', priority: 0, nodes: [], is_active: true }) }
function selectTemplate(t: Template) { Object.assign(draft, JSON.parse(JSON.stringify(t)) as Template) }
function addNode() { editingIndex.value = -1; Object.assign(node, { step: draft.nodes.length + 1, name: '', type: 'OR', approver_type: 'USER', targets: [], condition_logic: 'AND', conditions: [] }); targetText.value = ''; conditional.value = false; rows.value = []; drawer.value = true }
function editNode(index: number) {
  editingIndex.value = index; Object.assign(node, JSON.parse(JSON.stringify(draft.nodes[index])) as Node); targetText.value = node.targets.join(', ')
  conditional.value = node.conditions.length > 0
  rows.value = node.conditions.map(c => ({ field: c.field, op: c.op, value: Array.isArray(c.value) ? c.value.join(', ') : String(c.value) }))
  drawer.value = true
}
function renumber() { draft.nodes.forEach((n, i) => { n.step = i + 1 }) }
function move(index: number, offset: number) { const to = index + offset; if (to < 0 || to >= draft.nodes.length) return; [draft.nodes[index], draft.nodes[to]] = [draft.nodes[to], draft.nodes[index]]; renumber() }
async function remove(index: number) { try { await ElMessageBox.confirm('删除这个审批节点？', '确认删除'); draft.nodes.splice(index, 1); renumber() } catch { /* canceled */ } }
function parseValue(row: { field: string; op: string; value: string }): Condition['value'] {
  const type = fieldType(row.field)
  const one = (raw: string) => type === 'number' ? Number(raw.trim()) : type === 'boolean' ? raw.trim() === 'true' : raw.trim()
  return row.op === 'in' ? row.value.split(',').map(one) : one(row.value)
}
function saveNode() {
  const targets = targetText.value.split(',').map(x => x.trim()).filter(Boolean).map(x => node.approver_type === 'USER' ? Number(x) : x)
  if (!node.name.trim() || !targets.length || targets.some(x => typeof x === 'number' && (!Number.isSafeInteger(x) || x <= 0))) { ElMessage.warning('请填写节点名称和有效审批人'); return }
  const conditions: Condition[] = conditional.value ? rows.value.map(r => ({ field: r.field, op: r.op, value: parseValue(r) })) : []
  if (conditional.value && (!rows.value.length || rows.value.some(r => !r.field || !r.op || !r.value.trim()) || conditions.some(c => typeof c.value === 'number' && !Number.isFinite(c.value)))) { ElMessage.warning('请填写完整的触发条件'); return }
  const saved: Node = { step: editingIndex.value < 0 ? draft.nodes.length + 1 : editingIndex.value + 1, name: node.name.trim(), type: node.type, approver_type: node.approver_type, targets, condition_logic: node.condition_logic, conditions }
  if (editingIndex.value < 0) draft.nodes.push(saved); else draft.nodes[editingIndex.value] = saved
  renumber(); drawer.value = false
}
async function saveTemplate() {
  if (!draft.name.trim() || !draft.biz_type.trim() || !draft.nodes.length) { ElMessage.warning('请填写模板名称、业务类型并添加节点'); return }
  loading.value = true
  try { const saved = await approvalApi.saveTemplate({ ...draft, id: draft.id || undefined }); Object.assign(draft, saved); await loadTemplates(); ElMessage.success('模板已保存') }
  catch (e) { ElMessage.error(String(e)) } finally { loading.value = false }
}
</script>

<template>
  <main class="page config-page">
    <div class="page-title"><div><h1>管理端 · 审批流程模板</h1><p class="muted">按顺序配置审批节点，发起时会固定实际执行步骤。</p></div><el-button type="primary" @click="newTemplate">新建模板</el-button></div>
    <div class="config-grid">
      <el-card class="template-list"><template #header>已有模板</template><el-empty v-if="!templates.length" description="暂无模板" :image-size="80" /><button v-for="t in templates" :key="t.id" class="template-item" :class="{ selected: t.id === draft.id }" @click="selectTemplate(t)"><strong>{{ t.name }}</strong><small>{{ t.biz_type }} · 优先级 {{ t.priority }} · {{ t.is_active ? '启用' : '停用' }}</small></button></el-card>
      <div class="editor">
        <el-card><el-form label-width="90px"><el-form-item label="模板名称"><el-input v-model="draft.name" maxlength="100" placeholder="例如：费用报销审批" /></el-form-item><el-form-item label="业务类型"><el-input v-model="draft.biz_type" maxlength="50" placeholder="例如：EXPENSE" /></el-form-item><el-form-item label="优先级"><el-input-number v-model="draft.priority" :min="-1000" :max="1000" /></el-form-item><el-form-item label="启用"><el-switch v-model="draft.is_active" /></el-form-item></el-form></el-card>
        <section class="steps"><div class="section-head"><h2>审批步骤</h2><el-button type="primary" plain @click="addNode">添加节点</el-button></div><el-empty v-if="!draft.nodes.length" description="从添加第一个节点开始" :image-size="80" />
          <template v-for="(n, i) in draft.nodes" :key="i"><div class="node-card" @click="editNode(i)"><div class="node-number">{{ i + 1 }}</div><div class="node-copy"><strong>{{ n.name }}</strong><small>{{ n.type === 'OR' ? '或签' : '会签' }} · {{ n.approver_type === 'ROLE' ? '角色' : '指定用户' }} {{ n.targets.join('、') }} · {{ n.conditions.length ? `${n.condition_logic} 条件` : '始终触发' }}</small></div><div class="node-actions"><el-button size="small" :disabled="i === 0" @click.stop="move(i, -1)">上移</el-button><el-button size="small" :disabled="i === draft.nodes.length - 1" @click.stop="move(i, 1)">下移</el-button><el-button size="small" type="danger" plain @click.stop="remove(i)">删除</el-button></div></div><div v-if="i < draft.nodes.length - 1" class="step-arrow">↓</div></template>
        </section><div class="save-bar"><el-button type="primary" size="large" :loading="loading" @click="saveTemplate">保存模板</el-button></div>
      </div>
    </div>
    <el-drawer v-model="drawer" :title="editingIndex < 0 ? '添加审批节点' : '配置审批节点'" size="min(560px, 100%)"><el-form label-position="top"><el-form-item label="节点名称"><el-input v-model="node.name" maxlength="100" /></el-form-item><el-form-item label="审批方式"><el-radio-group v-model="node.type"><el-radio-button value="OR">或签 · 一人同意</el-radio-button><el-radio-button value="AND">会签 · 全员同意</el-radio-button></el-radio-group></el-form-item><el-form-item label="审批人类型"><el-radio-group v-model="node.approver_type"><el-radio-button value="USER">指定用户</el-radio-button><el-radio-button value="ROLE">角色</el-radio-button></el-radio-group></el-form-item><el-form-item :label="node.approver_type === 'USER' ? '用户 ID（逗号分隔）' : '角色标识（逗号分隔）'"><el-input v-model="targetText" placeholder="例如：1001, 1002" /></el-form-item><el-divider /><el-form-item label="触发方式"><el-switch v-model="conditional" active-text="按条件触发" inactive-text="始终触发" /></el-form-item><template v-if="conditional"><el-form-item label="条件关系"><el-radio-group v-model="node.condition_logic"><el-radio-button value="AND">满足全部</el-radio-button><el-radio-button value="OR">满足任一</el-radio-button></el-radio-group></el-form-item><div v-for="(row, i) in rows" :key="i" class="condition-row"><el-select v-model="row.field" placeholder="字段" @change="row.op = '=='; row.value = ''"><el-option v-for="f in fields" :key="f.name" :label="f.label" :value="f.name" /></el-select><el-select v-model="row.op" placeholder="运算符"><el-option v-for="op in filteredOperators(row.field)" :key="op" :label="op" :value="op" /></el-select><el-input v-model="row.value" :placeholder="row.op === 'in' ? '多个值以逗号分隔' : '比较值'" /><el-button type="danger" text @click="rows.splice(i, 1)">删除</el-button></div><el-button plain @click="rows.push({ field: '', op: '==', value: '' })">添加条件</el-button></template></el-form><template #footer><el-button @click="drawer = false">取消</el-button><el-button type="primary" @click="saveNode">确定</el-button></template></el-drawer>
  </main>
</template>

<style scoped>
.page-title,.section-head { display:flex;justify-content:space-between;align-items:center;gap:16px }.page-title h1 { margin:0;font-size:26px }.page-title p { margin:8px 0 0 }.config-grid { display:grid;grid-template-columns:260px minmax(0,1fr);gap:20px;margin-top:24px }.template-list { align-self:start }.template-item { display:block;text-align:left;width:100%;padding:12px;background:#fff;border:1px solid #e7ebf1;border-radius:10px;margin-bottom:8px;cursor:pointer }.template-item.selected { border-color:#409eff;background:#f0f7ff }.template-item strong,.template-item small { display:block }.template-item small { color:#85909e;margin-top:5px }.editor { min-width:0 }.steps { margin:24px 0 }.steps h2 { font-size:18px }.node-card { display:flex;align-items:center;gap:14px;padding:18px;background:#fff;border:1px solid #e5ebf2;border-radius:12px;cursor:pointer }.node-number { width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#eaf3ff;color:#256cc2;flex:none }.node-copy { flex:1;min-width:0 }.node-copy strong,.node-copy small { display:block }.node-copy small { color:#7b8797;margin-top:5px;overflow-wrap:anywhere }.node-actions { display:flex }.step-arrow { text-align:center;color:#6b9bd3;font-size:28px;line-height:42px }.save-bar { text-align:right }.condition-row { display:grid;grid-template-columns:1fr 90px 1.5fr auto;gap:8px;margin-bottom:10px }
@media(max-width:800px){.config-grid{grid-template-columns:1fr}.template-list{max-height:220px;overflow:auto}.node-card{flex-wrap:wrap}.node-actions{width:100%;justify-content:flex-end}.condition-row{grid-template-columns:1fr 82px}.condition-row .el-input{grid-column:1 / 2}}
</style>
