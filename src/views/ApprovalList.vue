<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { approvalApi } from '../api'
import type { InstancePage } from '../types'

const categories = [{ value: '', label: '全部' }, { value: 'ADMIN', label: '行政' }, { value: 'HR', label: '人事' }, { value: 'FINANCE', label: '财务' }, { value: 'PROJECT', label: '项目' }]
const statuses = [{ value: '', label: '全部' }, { value: 'PENDING', label: '待审批' }, { value: 'APPROVED', label: '已通过' }, { value: 'REJECTED', label: '已驳回' }, { value: 'CANCELED', label: '已撤销' }]
const category = ref('')
const status = ref('')
const scope = ref('all')
const search = ref('')
const page = ref(1)
const result = ref<InstancePage>({ items: [], total: 0, page: 1, page_size: 20 })
const loading = ref(false)
const categoryName = (value: string) => categories.find(item => item.value === value)?.label || value
const statusName = (value: string) => statuses.find(item => item.value === value)?.label || value
const format = (value: string) => new Date(value).toLocaleString('zh-CN')
async function load() { loading.value = true; try { result.value = await approvalApi.instances({ category: category.value, status: status.value, scope: scope.value, q: search.value.trim(), page: page.value, page_size: 20 }) } catch (e) { ElMessage.error(String(e)) } finally { loading.value = false } }
function filter(key: 'category' | 'status' | 'scope', value: string) { if (key === 'category') category.value = value; if (key === 'status') status.value = value; if (key === 'scope') scope.value = value; page.value = 1; void load() }
function turn(offset: number) { page.value += offset; void load() }
onMounted(load)
</script>

<template><main class="page list-page"><header class="list-title"><div><h1>审批列表</h1><p class="muted">查看各类审批单与处理进度</p></div><router-link class="primary-link" to="/approval/start">＋ 发起审批</router-link></header>
  <nav class="category-nav" aria-label="审批分类"><button v-for="item in categories" :key="item.value" :class="{ active: category === item.value }" @click="filter('category', item.value)">{{ item.label }}</button></nav>
  <section class="list-panel"><div class="list-toolbar"><div class="status-nav"><button v-for="item in statuses" :key="item.value" :class="{ active: status === item.value }" @click="filter('status', item.value)">{{ item.label }}</button></div><div class="search-box"><el-input v-model="search" clearable placeholder="搜索审批标题或业务标识" @keyup.enter="page = 1; load()" /><el-button @click="page = 1; load()">搜索</el-button></div></div>
    <div class="scope-nav"><button :class="{ active: scope === 'all' }" @click="filter('scope','all')">全部可见</button><button :class="{ active: scope === 'mine' }" @click="filter('scope','mine')">我发起的</button><button :class="{ active: scope === 'todo' }" @click="filter('scope','todo')">待我审批</button></div>
    <div v-loading="loading" class="table-wrap"><table><thead><tr><th>审批单</th><th>分类</th><th>申请人</th><th>当前节点</th><th>状态</th><th>发起时间</th></tr></thead><tbody><tr v-for="item in result.items" :key="item.id"><td><router-link :to="`/approval/instances/${item.id}`">{{ item.title }}</router-link><small>{{ item.biz_type }} · #{{ item.id }}</small></td><td><span class="category-tag" :class="item.category.toLowerCase()">{{ categoryName(item.category) }}</span></td><td>{{ item.applicant_name }}</td><td>{{ item.current_node || '—' }}</td><td><span class="status-tag" :class="item.status.toLowerCase()">{{ statusName(item.status) }}</span></td><td>{{ format(item.created_at) }}</td></tr><tr v-if="!result.items.length"><td colspan="6" class="empty">当前筛选下暂无审批单</td></tr></tbody></table></div>
    <footer class="pagination"><span>共 {{ result.total }} 条 · 第 {{ result.page }} 页</span><div><el-button size="small" :disabled="page <= 1" @click="turn(-1)">上一页</el-button><el-button size="small" :disabled="page * result.page_size >= result.total" @click="turn(1)">下一页</el-button></div></footer>
  </section>
</main></template>

<style scoped>.list-page{max-width:1180px}.list-title{display:flex;justify-content:space-between;align-items:center;gap:15px}.list-title h1{margin:0;font-size:27px}.list-title p{margin:7px 0 0}.primary-link{background:#1677e8;color:white;border-radius:6px;padding:10px 16px;text-decoration:none;font-size:14px;font-weight:600}.category-nav{display:flex;gap:24px;margin-top:25px;border-bottom:1px solid #e5eaf1;overflow:auto}.category-nav button,.status-nav button,.scope-nav button{border:0;background:transparent;cursor:pointer;color:#4f5e70;white-space:nowrap}.category-nav button{padding:0 7px 15px;font-size:15px;font-weight:600;border-bottom:3px solid transparent}.category-nav button.active{color:#1677e8;border-color:#1677e8}.list-panel{background:#fff;border:1px solid #e6eaf0;border-radius:8px;margin-top:18px;overflow:hidden}.list-toolbar{display:flex;justify-content:space-between;gap:16px;padding:15px 18px}.status-nav{display:flex;gap:3px;flex-wrap:wrap}.status-nav button{padding:8px 13px;border-radius:5px;font-size:13px}.status-nav button.active{background:#eaf3ff;color:#1677e8;font-weight:700}.search-box{display:flex;gap:8px;min-width:280px}.scope-nav{display:flex;gap:20px;padding:0 20px 12px;border-bottom:1px solid #edf0f3}.scope-nav button{padding:6px 0;font-size:13px}.scope-nav button.active{color:#1677e8;font-weight:700}.table-wrap{overflow-x:auto;min-height:240px}table{width:100%;border-collapse:collapse;min-width:800px}th{background:#f8fafc;text-align:left;color:#607087;font-size:12px;font-weight:650;padding:13px 18px}td{border-top:1px solid #edf0f3;padding:14px 18px;font-size:13px;color:#3b4a5e}td:first-child a{font-weight:650;color:#1677e8;text-decoration:none}td:first-child small{display:block;color:#9aa7b6;margin-top:5px}.empty{text-align:center;color:#94a0ae;padding:60px}.category-tag,.status-tag{display:inline-block;border-radius:5px;padding:4px 8px;background:#edf4fd;color:#2c77c1}.category-tag.hr{background:#eef8ef;color:#43934c}.category-tag.finance{background:#f4effc;color:#8358b7}.category-tag.project{background:#fff3e8;color:#c57a28}.status-tag.approved{background:#eaf8ef;color:#2c965a}.status-tag.rejected{background:#fff0ef;color:#d35e56}.status-tag.canceled{background:#eff1f4;color:#808b98}.pagination{display:flex;justify-content:space-between;align-items:center;padding:14px 18px;color:#8290a0;font-size:12px;border-top:1px solid #edf0f3}
@media(max-width:700px){.list-title h1{font-size:23px}.list-toolbar{display:block}.status-nav{margin-bottom:12px}.search-box{min-width:0}.category-nav{gap:12px}.scope-nav{gap:14px}.pagination{gap:10px}}
</style>
