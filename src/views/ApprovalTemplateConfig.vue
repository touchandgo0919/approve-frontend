<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { approvalApi } from '../api'
import VisualFormBuilder from '../components/VisualFormBuilder.vue'
import type { ApprovalRole, ApprovalUser, Category, Condition, Field, Node, Template } from '../types'

const templates = ref<Template[]>([])
const loading = ref(false)
const listLoading = ref(false)
const editorOpen = ref(false)
const query = ref('')
const initialDraft = ref('')
const activeTab = ref('basic')
const draft = reactive<Template>({ id: 0, name: '', biz_type: 'EXPENSE', category: 'FINANCE', priority: 0, form_schema: [], nodes: [], permission_config: { mode: 'ALL', user_ids: [], role_codes: [] }, is_active: true })
const users = ref<ApprovalUser[]>([])
const roles = ref<ApprovalRole[]>([])
const nodeDrawer = ref(false)
const nodeIndex = ref(-1)
const nodeDraft = reactive<Node>({ step: 1, name: '', type: 'OR', approver_type: 'USER', targets: [], condition_logic: 'AND', conditions: [] })
const nodeForm = computed<Field[]>({ get: () => nodeDraft.form_schema || [], set: value => { nodeDraft.form_schema = value } })
const conditional = ref(false)
const conditionRows = ref<Array<{ field: string; op: string; value: string }>>([])
const conditionFields = computed(() => draft.form_schema.filter(f => f.type !== 'attachment'))
const fieldFor = (name: string) => draft.form_schema.find(f => f.name === name)
const fieldLabel = (name: string) => fieldFor(name)?.label || name
const operatorsFor = (name: string) => fieldFor(name)?.type === 'number' ? ['==', '!=', '>', '>=', '<', '<=', 'in'] : fieldFor(name)?.type === 'multi_select' ? ['contains'] : ['==', '!=', 'in']
const conditionText = (node: Node) => node.conditions.length
  ? node.conditions.map(c => `${fieldLabel(c.field)} ${c.op} ${Array.isArray(c.value) ? c.value.join('、') : c.value}`).join(node.condition_logic === 'AND' ? ' 且 ' : ' 或 ')
  : '始终进入'
const targetLabels = (node: Node) => node.targets.map(target => node.approver_type === 'USER' ? users.value.find(user => user.id === Number(target))?.name || target : roles.value.find(role => role.code === target)?.name || target).join('、')
const categoryNames: Record<Category, string> = { ADMIN: '行政', HR: '人事', FINANCE: '财务', PROJECT: '项目' }
const permissionLabel = (template: Template) => template.permission_config?.mode === 'RESTRICTED' ? `指定 ${template.permission_config.user_ids.length} 人 / ${template.permission_config.role_codes.length} 角色` : '所有登录用户'
const visibleTemplates = computed(() => templates.value.filter(item => `${item.name} ${item.biz_type} ${categoryNames[item.category]}`.toLowerCase().includes(query.value.trim().toLowerCase())))

async function loadTemplates() {
  listLoading.value = true
  try {
    templates.value = await approvalApi.templates()
  } catch (e) { ElMessage.error(String(e)) } finally { listLoading.value = false }
}
onMounted(async () => { await Promise.all([loadTemplates(), approvalApi.users().then(v => { users.value = v }), approvalApi.roles().then(v => { roles.value = v })].map(p => p.catch(e => ElMessage.error(String(e))))) })
function newTemplate() {
  Object.assign(draft, { id: 0, name: '', biz_type: '', category: 'ADMIN', priority: 0, form_schema: [], nodes: [], permission_config: { mode: 'ALL', user_ids: [], role_codes: [] }, is_active: true })
  activeTab.value = 'basic'
  initialDraft.value = JSON.stringify(draft)
  editorOpen.value = true
}
async function editTemplate(template: Template) {
  Object.assign(draft, JSON.parse(JSON.stringify(template)) as Template)
  draft.form_schema ||= []
  draft.permission_config ||= { mode: 'ALL', user_ids: [], role_codes: [] }
  activeTab.value = 'basic'
  editorOpen.value = true
  if (!draft.form_schema.length) {
    const id = draft.id
    try {
      const fields = await approvalApi.fields(draft.biz_type)
      if (draft.id === id && !draft.form_schema.length) draft.form_schema = fields
    } catch { /* A legacy template may have no registered fields. */ }
  }
  initialDraft.value = JSON.stringify(draft)
}
async function closeEditor() {
  if (JSON.stringify(draft) !== initialDraft.value) {
    try { await ElMessageBox.confirm('未保存的修改将丢失，确定返回模板列表？', '返回模板列表', { confirmButtonText: '返回列表', cancelButtonText: '继续编辑', type: 'warning' }) }
    catch { return }
  }
  nodeDrawer.value = false
  editorOpen.value = false
}
function addNode() {
  nodeIndex.value = -1
  Object.assign(nodeDraft, { step: draft.nodes.length + 1, name: '', type: 'OR', approver_type: 'USER', targets: [], condition_logic: 'AND', conditions: [], form_schema: [] })
  conditional.value = false
  conditionRows.value = []
  nodeDrawer.value = true
}
function editNode(index: number) {
  nodeIndex.value = index
  Object.assign(nodeDraft, JSON.parse(JSON.stringify(draft.nodes[index])) as Node)
  nodeDraft.form_schema ||= []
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
  const targets = nodeDraft.targets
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
  const saved: Node = { step: nodeIndex.value < 0 ? draft.nodes.length + 1 : nodeIndex.value + 1, name: nodeDraft.name.trim(), type: nodeDraft.type, approver_type: nodeDraft.approver_type, targets, condition_logic: nodeDraft.condition_logic, conditions, form_schema: nodeDraft.form_schema || [] }
  if (nodeIndex.value < 0) draft.nodes.push(saved)
  else draft.nodes[nodeIndex.value] = saved
  renumber()
  nodeDrawer.value = false
}
async function saveTemplate() {
  if (!draft.name.trim() || !draft.biz_type.trim()) { activeTab.value = 'basic'; ElMessage.warning('请填写模板名称和业务类型标识'); return }
  if (!draft.form_schema.length) { activeTab.value = 'form'; ElMessage.warning('请至少添加一个申请表单字段'); return }
  if (!draft.nodes.length) { activeTab.value = 'flow'; ElMessage.warning('请至少添加一个审批节点'); return }
  if (draft.permission_config.mode === 'RESTRICTED' && !draft.permission_config.user_ids.length && !draft.permission_config.role_codes.length) { activeTab.value = 'permission'; ElMessage.warning('请至少选择一个可发起的用户或角色'); return }
  loading.value = true
  try {
    const saved = await approvalApi.saveTemplate({ ...draft, id: draft.id || undefined })
    Object.assign(draft, saved)
    await loadTemplates()
    query.value = ''
    editorOpen.value = false
    ElMessage.success('模板已保存；新发起的审批会使用新版本')
  } catch (e) { ElMessage.error(String(e)) } finally { loading.value = false }
}
</script>

<template>
  <main class="page config-page">
    <header class="page-title"><div><button v-if="editorOpen" class="back-link" type="button" @click="closeEditor">← 返回模板列表</button><p class="eyebrow">WORKFLOW BUILDER</p><h1>审批设计台</h1><p class="muted">{{ editorOpen ? '配置基本信息、表单、流程和发起权限。保存后仅影响新发起的审批。' : '选择模板进行编辑，或新建一个审批模板。' }}</p></div><el-button v-if="!editorOpen" type="primary" @click="newTemplate">新建模板</el-button></header>
    <section v-if="!editorOpen" class="template-panel">
      <div class="list-toolbar"><div><h2>流程模板</h2><p>共 {{ visibleTemplates.length }} 条模板</p></div><el-input v-model="query" clearable placeholder="搜索模板名称、业务类型或分类" /></div>
      <div v-loading="listLoading" class="template-table"><table><thead><tr><th>模板名称</th><th>业务类型</th><th>分类</th><th>优先级</th><th>设计内容</th><th>状态</th><th>操作</th></tr></thead><tbody><tr v-for="item in visibleTemplates" :key="item.id"><td><strong>{{ item.name }}</strong><small>ID {{ item.id }}</small></td><td>{{ item.biz_type }}</td><td><span class="category-tag" :class="item.category.toLowerCase()">{{ categoryNames[item.category] }}</span></td><td>{{ item.priority }}</td><td>{{ item.form_schema?.length || 0 }} 个字段 · {{ item.nodes.length }} 个节点 · {{ permissionLabel(item) }}</td><td><span :class="item.is_active ? 'enabled' : 'disabled'">{{ item.is_active ? '启用' : '停用' }}</span></td><td><el-button link type="primary" @click="editTemplate(item)">编辑</el-button></td></tr><tr v-if="!visibleTemplates.length"><td colspan="7" class="empty">{{ query ? '没有匹配的模板' : '暂无模板，点击右上角新建' }}</td></tr></tbody></table></div>
    </section>
    <div v-else class="editor">
        <div class="editor-heading"><div><span class="editor-kicker">模板配置</span><h2>{{ draft.name || '新建审批模板' }}</h2><p>{{ draft.biz_type || '填写业务类型标识' }} · {{ draft.form_schema.length }} 个表单字段 · {{ draft.nodes.length }} 个审批节点</p></div><el-tag :type="draft.is_active ? 'success' : 'info'" effect="light">{{ draft.is_active ? '启用中' : '已停用' }}</el-tag></div>
        <el-tabs v-model="activeTab" class="design-tabs">
          <el-tab-pane name="basic" label="基本信息"><el-card class="base-card"><div class="basic-intro"><h3>基本信息</h3><p>设置模板名称、业务分类和匹配顺序，然后继续设计申请表单与审批流程。</p></div><el-form label-position="top" class="base-form"><el-form-item label="模板名称" class="field-wide"><el-input v-model="draft.name" maxlength="100" placeholder="例如：采购审批" /></el-form-item><el-form-item label="业务类型标识"><el-input v-model="draft.biz_type" maxlength="50" placeholder="例如：PURCHASE" /></el-form-item><el-form-item label="审批分类"><el-select v-model="draft.category" style="width:100%"><el-option label="行政" value="ADMIN" /><el-option label="人事" value="HR" /><el-option label="财务" value="FINANCE" /><el-option label="项目" value="PROJECT" /></el-select></el-form-item><el-form-item label="匹配优先级"><el-input-number v-model="draft.priority" :min="-1000" :max="1000" /></el-form-item><el-form-item label="启用模板"><el-switch v-model="draft.is_active" /></el-form-item></el-form><p class="basic-hint">同一业务类型有多个启用模板时，优先使用优先级较高的模板；保存后的修改只影响新发起的审批。</p></el-card></el-tab-pane>
          <el-tab-pane name="form" label="表单设计"><VisualFormBuilder :key="draft.id" v-model="draft.form_schema" :title="draft.name || '申请表单'" /></el-tab-pane>
          <el-tab-pane name="flow" label="流程设计">
            <section class="design-section"><div class="section-head"><div><h2>审批流程</h2><p class="muted">按顺序执行；条件满足进入节点，不满足则跳过。支持或签与会签。</p></div><el-button type="primary" plain @click="addNode">添加节点</el-button></div>
              <el-empty v-if="!draft.nodes.length" description="添加第一个审批节点" :image-size="80" />
              <template v-for="(node, i) in draft.nodes" :key="i"><div class="node-card"><div class="node-number">{{ i + 1 }}</div><div class="node-copy"><strong>{{ node.name }}</strong><small>{{ node.type === 'OR' ? '或签 · 一人同意' : '会签 · 全员同意' }} · {{ node.approver_type === 'ROLE' ? '角色' : '指定用户' }} {{ targetLabels(node) }} · 节点表单 {{ node.form_schema?.length || 0 }} 项</small><div class="branch"><span>条件分支</span><b>{{ conditionText(node) }}</b><small>{{ node.conditions.length ? '满足 → 进入本节点　不满足 → 跳过本节点' : '所有申请均进入本节点' }}</small></div></div><div class="card-actions"><el-button size="small" @click="editNode(i)">配置节点</el-button><el-button size="small" :disabled="i === 0" @click="moveNode(i, -1)">↑</el-button><el-button size="small" :disabled="i === draft.nodes.length - 1" @click="moveNode(i, 1)">↓</el-button><el-button size="small" type="danger" text @click="removeNode(i)">删除</el-button></div></div><div v-if="i < draft.nodes.length - 1" class="step-arrow">↓</div></template>
            </section>
          </el-tab-pane>
          <el-tab-pane name="permission" label="权限设计">
            <el-card class="base-card permission-card">
              <div class="basic-intro"><h3>发起权限</h3><p>控制哪些登录用户能在发起页看到并提交该流程。管理员始终可以使用。</p></div>
              <el-radio-group v-model="draft.permission_config.mode" class="permission-mode"><el-radio value="ALL">所有登录用户</el-radio><el-radio value="RESTRICTED">指定用户或角色</el-radio></el-radio-group>
              <div v-if="draft.permission_config.mode === 'RESTRICTED'" class="permission-selectors"><el-form label-position="top"><el-form-item label="指定用户"><el-select v-model="draft.permission_config.user_ids" multiple filterable clearable style="width:100%" placeholder="选择可发起的用户"><el-option v-for="item in users.filter(u => u.is_active)" :key="item.id" :label="`${item.name} · ${item.department || `ID ${item.id}`}`" :value="item.id" /></el-select></el-form-item><el-form-item label="指定角色"><el-select v-model="draft.permission_config.role_codes" multiple filterable clearable style="width:100%" placeholder="选择可发起的角色"><el-option v-for="item in roles.filter(r => r.is_active)" :key="item.code" :label="item.name" :value="item.code" /></el-select></el-form-item></el-form><p class="hint">用户和角色取并集；选择角色时，该角色下当前启用的成员均可发起。至少选择一项。</p></div>
              <div class="permission-rules"><h3>其他权限边界</h3><ul><li>模板、用户和角色配置仅管理员可修改。</li><li>审批单详情仅管理员、发起人和相关审批人可查看。</li><li>持有效快捷审批链接的人可查看该待办摘要并处理，链接默认 48 小时有效。</li></ul></div>
            </el-card>
          </el-tab-pane>
        </el-tabs>
        <div class="save-bar"><span class="muted">{{ draft.form_schema.length }} 个表单字段 · {{ draft.nodes.length }} 个审批节点 · {{ permissionLabel(draft) }}</span><el-button type="primary" size="large" :loading="loading" @click="saveTemplate">保存模板</el-button></div>
    </div>
    <el-drawer v-model="nodeDrawer" :title="nodeIndex < 0 ? '添加审批节点' : '配置审批节点'" size="min(860px, 100%)"><el-form label-position="top"><el-form-item label="节点名称"><el-input v-model="nodeDraft.name" maxlength="100" placeholder="例如：财务终审" /></el-form-item><el-form-item label="审批方式"><el-radio-group v-model="nodeDraft.type"><el-radio-button value="OR">或签 · 一人同意</el-radio-button><el-radio-button value="AND">会签 · 全员同意</el-radio-button></el-radio-group></el-form-item><el-form-item label="审批人类型"><el-radio-group v-model="nodeDraft.approver_type" @change="nodeDraft.targets = []"><el-radio-button value="USER">指定用户</el-radio-button><el-radio-button value="ROLE">角色</el-radio-button></el-radio-group></el-form-item><el-form-item :label="nodeDraft.approver_type === 'USER' ? '选择审批用户' : '选择审批角色'"><el-select v-model="nodeDraft.targets" multiple filterable style="width:100%" placeholder="请选择，可多选"><el-option v-for="user in users.filter(u => u.is_active)" v-if="nodeDraft.approver_type === 'USER'" :key="user.id" :label="`${user.name} · ${user.department}`" :value="user.id" /><el-option v-for="role in roles.filter(r => r.is_active)" v-if="nodeDraft.approver_type === 'ROLE'" :key="role.code" :label="role.name" :value="role.code" /></el-select></el-form-item><el-divider>条件分支</el-divider><el-form-item label="进入条件"><el-switch v-model="conditional" active-text="按表单值判断" inactive-text="始终进入" /></el-form-item><template v-if="conditional"><el-form-item label="多个条件的关系"><el-radio-group v-model="nodeDraft.condition_logic"><el-radio-button value="AND">满足全部</el-radio-button><el-radio-button value="OR">满足任一</el-radio-button></el-radio-group></el-form-item><div v-for="(row, i) in conditionRows" :key="i" class="condition-row"><el-select v-model="row.field" placeholder="表单字段" @change="row.op = fieldFor(row.field)?.type === 'multi_select' ? 'contains' : '=='; row.value = ''"><el-option v-for="field in conditionFields" :key="field.name" :label="field.label" :value="field.name" /></el-select><el-select v-model="row.op" placeholder="比较"><el-option v-for="op in operatorsFor(row.field)" :key="op" :label="op" :value="op" /></el-select><el-select v-if="fieldFor(row.field)?.type === 'boolean' && row.op !== 'in'" v-model="row.value" placeholder="条件值"><el-option label="是" value="true" /><el-option label="否" value="false" /></el-select><el-select v-else-if="['select','radio','multi_select'].includes(fieldFor(row.field)?.type || '') && row.op !== 'in'" v-model="row.value" placeholder="条件值"><el-option v-for="option in fieldFor(row.field)?.options" :key="option" :label="option" :value="option" /></el-select><el-input v-else v-model="row.value" :type="fieldFor(row.field)?.type === 'number' && row.op !== 'in' ? 'number' : 'text'" :placeholder="row.op === 'in' ? '多个值用逗号分隔' : fieldFor(row.field)?.type === 'number' ? '阈值，如 5000' : '比较值'" /><el-button type="danger" text @click="conditionRows.splice(i, 1)">删除</el-button></div><el-button plain @click="conditionRows.push({ field: '', op: '==', value: '' })">添加条件</el-button><p class="hint">例如：申请金额 ≥ 5000 时进入财务节点；低于 5000 时跳过该节点。</p></template></el-form><el-divider>本节点审批表单</el-divider><p class="hint">审批人在快捷页同意时填写；驳回时不要求填写。</p><VisualFormBuilder :key="nodeIndex" v-model="nodeForm" :title="nodeDraft.name || '节点表单'" /><template #footer><el-button @click="nodeDrawer = false">取消</el-button><el-button type="primary" @click="saveNode">确定</el-button></template></el-drawer>
  </main>
</template>

<style scoped>
.page-title,.section-head{display:flex;justify-content:space-between;align-items:center;gap:16px}
.page-title h1{margin:0;font-size:27px}.page-title p{margin:7px 0 0}
.eyebrow{letter-spacing:.14em;color:#4386cd;font-size:11px;font-weight:700}
.back-link{border:0;background:transparent;padding:0;margin:0 0 14px;color:#2877ce;font:inherit;font-size:13px;font-weight:600;cursor:pointer}
.back-link:hover{text-decoration:underline}.template-panel{margin-top:24px;background:#fff;border:1px solid #e6eaf0;border-radius:10px;overflow:hidden}
.list-toolbar{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:18px 20px}.list-toolbar h2{font-size:18px;margin:0}.list-toolbar p{font-size:12px;color:#8996a6;margin:5px 0 0}.list-toolbar .el-input{width:300px;max-width:100%}
.template-table{overflow-x:auto;min-height:200px}.template-table table{width:100%;min-width:700px;border-collapse:collapse}.template-table th{background:#f8fafc;color:#617087;text-align:left;font-size:12px;font-weight:650;padding:13px 10px;white-space:nowrap}
.template-table td{border-top:1px solid #edf0f3;color:#3b4a5e;font-size:13px;padding:16px 10px;white-space:nowrap}.template-table tbody tr:hover td{background:#fafcff}
.template-table td:first-child strong,.template-table td:first-child small{display:block}.template-table td:first-child strong{font-weight:650;color:#263b56}.template-table td:first-child small{margin-top:5px;color:#9aa7b6}
.template-table th:last-child,.template-table td:last-child{position:sticky;right:0;background:#fff;box-shadow:-8px 0 14px -14px #526279}.template-table th:last-child{background:#f8fafc}.template-table tbody tr:hover td:last-child{background:#fafcff}
.template-table .empty{text-align:center;color:#94a0ae;padding:55px 16px}.category-tag,.enabled,.disabled{display:inline-block;border-radius:5px;padding:4px 8px;background:#edf4fd;color:#2c77c1}
.category-tag.hr{background:#eef8ef;color:#43934c}.category-tag.finance{background:#f4effc;color:#8358b7}.category-tag.project{background:#fff3e8;color:#c57a28}
.enabled{background:#eaf8ef;color:#2c965a}.disabled{background:#eff1f4;color:#808b98}
.editor{min-width:0;margin-top:24px}.editor-heading{display:flex;justify-content:space-between;align-items:center;gap:16px;margin:0 2px 18px}
.editor-heading h2{margin:4px 0 6px;font-size:21px;line-height:1.3}.editor-heading p{margin:0;color:#7b8797;font-size:12px;overflow-wrap:anywhere}
.editor-kicker{color:#4386cd;font-size:11px;font-weight:700;letter-spacing:.08em}
.design-tabs :deep(.el-tabs__header){margin:0 0 18px;padding:0 18px;background:#fff;border:1px solid #e8edf2;border-radius:11px}
.design-tabs :deep(.el-tabs__nav-wrap::after){height:0}.design-tabs :deep(.el-tabs__item){height:48px;font-size:14px;font-weight:600}
.design-tabs :deep(.el-tabs__content){overflow:visible}
.basic-intro{margin-bottom:22px;padding-bottom:18px;border-bottom:1px solid #edf0f4}.basic-intro h3{margin:0 0 6px;font-size:19px}.basic-intro p{margin:0;color:#7b8797;font-size:13px}
.base-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 20px}.field-wide{grid-column:1/-1}
.base-form :deep(.el-form-item){margin-bottom:20px}.basic-hint{margin:2px 0 0;padding:12px 14px;background:#f5f9fe;border-radius:8px;color:#66788e;font-size:12px;line-height:1.6}
.permission-card{max-width:880px}.permission-mode{display:flex;gap:26px;flex-wrap:wrap}.permission-selectors{margin-top:22px;max-width:680px}.permission-selectors .el-form{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.permission-rules{margin-top:25px;padding:18px 20px;background:#f6f8fb;border-radius:8px}.permission-rules h3{font-size:14px;margin:0 0 8px}.permission-rules ul{padding-left:20px;margin:0;color:#68788b;font-size:13px;line-height:1.9}
.design-section{background:#fff;border:1px solid #e8edf2;border-radius:12px;padding:22px}.design-section h2{font-size:19px;margin:0}.design-section p{font-size:13px;margin:5px 0 0}
.field-card,.node-card{display:flex;align-items:flex-start;gap:14px;padding:16px;border:1px solid #e5ebf2;border-radius:10px;margin-top:12px}
.field-icon,.node-number{width:32px;height:32px;border-radius:50%;display:grid;place-items:center;background:#eaf3ff;color:#256cc2;flex:none;font-size:13px;font-weight:700}
.field-copy,.node-copy{flex:1;min-width:0}.field-copy strong,.field-copy small,.node-copy strong,.node-copy small{display:block}
.field-copy small,.node-copy small{color:#7b8797;margin-top:6px;overflow-wrap:anywhere}.field-copy .el-tag{margin-left:5px}.card-actions{display:flex;flex-wrap:wrap;justify-content:flex-end}
.branch{margin-top:13px;border-left:3px solid #a6c9ec;background:#f5f9fe;border-radius:0 7px 7px 0;padding:10px 12px}.branch span{color:#3277bb;font-size:12px;margin-right:8px}.branch b{font-size:13px;font-weight:600;overflow-wrap:anywhere}.branch small{font-size:12px}
.step-arrow{text-align:center;color:#6b9bd3;font-size:27px;line-height:30px}.save-bar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:18px 0 0;padding:14px 18px;background:#fff;border:1px solid #e8edf2;border-radius:11px}
.condition-row{display:grid;grid-template-columns:minmax(130px,1fr) 85px minmax(145px,1.4fr) auto;gap:8px;margin-bottom:10px}.hint{font-size:12px;color:#8995a2;line-height:1.5;margin:6px 0}.config-page{max-width:1120px;padding-bottom:30px}
@media(max-width:1200px){.card-actions{width:100%;justify-content:flex-start}.field-card,.node-card{flex-wrap:wrap}}
@media(max-width:600px){.page-title{align-items:flex-start;flex-wrap:wrap}.list-toolbar{align-items:stretch;flex-direction:column;gap:12px}.list-toolbar .el-input{width:100%}.editor-heading h2{font-size:18px}.base-form,.permission-selectors .el-form{grid-template-columns:1fr}.permission-mode{gap:4px;align-items:flex-start;flex-direction:column}.design-section{padding:16px}.condition-row{grid-template-columns:1fr 82px}.condition-row .el-input,.condition-row .el-select:nth-child(3){grid-column:1 / 2}.save-bar{align-items:stretch;flex-direction:column}.save-bar .el-button{width:100%}}
</style>
