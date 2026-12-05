import type { ApprovalRole, ApprovalUser, AttachmentMeta, Detail, Field, FormDefinition, Instance, InstancePage, Node, SnapshotNode, Template } from './types'

let accessToken: () => string | undefined = () => undefined
/** Connect this to the host app's existing login state. Quick approval never calls it. */
export function setApprovalAccessTokenProvider(provider: () => string | undefined) { accessToken = provider }

async function request<T>(path: string, options: RequestInit = {}, authenticated = true): Promise<T> {
  const token = authenticated ? accessToken() : undefined
  const response = await fetch(`/api/approval${path}`, {
    ...options,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers },
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.error || `请求失败 (${response.status})`)
  return data as T
}
const post = <T>(path: string, body: unknown, authenticated = true) => request<T>(path, { method: 'POST', body: JSON.stringify(body) }, authenticated)
export const approvalApi = {
  dingTalkConfig: () => request<{ enabled: boolean }>('/dingtalk/config', {}, false),
  session: () => request<{ id: number; admin: boolean }>('/session'),
  login: (password: string) => post<{ id: number; admin: boolean }>('/session', { password }, false),
  logout: () => request<{ logged_out: boolean }>('/session', { method: 'DELETE' }, false),
  fields: (bizType: string) => request<Field[]>(`/fields?biz_type=${encodeURIComponent(bizType)}`),
  forms: () => request<FormDefinition[]>('/forms'),
  form: (bizType: string) => request<FormDefinition>(`/form?biz_type=${encodeURIComponent(bizType)}`),
  templates: () => request<Template[]>('/templates'),
  saveTemplate: (template: Omit<Template, 'id'> & { id?: number }) => request<Template>(template.id ? `/templates/${template.id}` : '/templates', { method: template.id ? 'PUT' : 'POST', body: JSON.stringify({ name: template.name, biz_type: template.biz_type, category: template.category, priority: template.priority, nodes: template.nodes, form_schema: template.form_schema, permission_config: template.permission_config, is_active: template.is_active }) }),
  users: () => request<ApprovalUser[]>('/users'),
  saveUser: (user: ApprovalUser) => request<ApprovalUser>(user.id ? `/users/${user.id}` : '/users', { method: user.id ? 'PUT' : 'POST', body: JSON.stringify({ name: user.name, department: user.department, email: user.email, dingtalk_union_id: user.dingtalk_union_id, is_active: user.is_active, role_codes: user.role_codes }) }),
  roles: () => request<ApprovalRole[]>('/roles'),
  saveRole: (role: ApprovalRole) => request<ApprovalRole>(role.id ? `/roles/${role.id}` : '/roles', { method: role.id ? 'PUT' : 'POST', body: JSON.stringify({ code: role.code, name: role.name, description: role.description, is_active: role.is_active }) }),
  instances: (params: { category?: string; status?: string; scope?: string; q?: string; page?: number; page_size?: number }) => request<InstancePage>(`/instances?${new URLSearchParams(Object.entries(params).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)])).toString()}`),
  preview: (bizType: string, templateId: number, formData: Record<string, unknown>) => post<{ snapshot_nodes: SnapshotNode[] }>('/preview', { biz_type: bizType, template_id: templateId, form_data: formData }),
  start: (input: { template_id: number; biz_type: string; biz_id: number; title: string; form_data: Record<string, unknown> }) => post<Instance>('/start', input),
  async uploadAttachment(file: File, quickToken?: string): Promise<AttachmentMeta> {
    const data = new FormData()
    data.append('file', file)
    const token = accessToken()
    const response = await fetch(quickToken ? `/api/approval/quick/${encodeURIComponent(quickToken)}/attachments` : '/api/approval/attachments', { method: 'POST', body: data, credentials: 'same-origin', cache: 'no-store', referrerPolicy: 'no-referrer', headers: token && !quickToken ? { Authorization: `Bearer ${token}` } : undefined })
    const result = await response.json().catch(() => ({}))
    if (!response.ok) throw new Error(result.error || `上传失败 (${response.status})`)
    return result as AttachmentMeta
  },
  deleteAttachment: (id: string) => request<{ deleted: boolean }>(`/attachments/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  async downloadAttachment(id: string, filename: string, quickToken?: string) {
    const token = quickToken ? undefined : accessToken()
    const response = await fetch(`/api/approval/attachments/${encodeURIComponent(id)}`, { credentials: 'same-origin', cache: 'no-store', referrerPolicy: 'no-referrer', headers: { ...(quickToken ? { 'X-Approval-Token': quickToken } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) } })
    if (!response.ok) throw new Error(`下载失败 (${response.status})`)
    const url = URL.createObjectURL(await response.blob())
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
  },
  detail: (id: number) => request<Detail>(`/instances/${id}`),
  refresh: (taskId: number) => post<{ url: string }>(`/tasks/${taskId}/refresh-token`, {}),
  cancel: (id: number) => post<Detail>('/cancel', { instance_id: id }),
  quick: (token: string) => request<{ detail: Detail; task: { id: number }; fields?: Field[] }>(`/quick/${encodeURIComponent(token)}`, {}, false),
  act: (action: 'approve' | 'reject', token: string, comment: string, formData: Record<string, unknown> = {}) => post<Detail>(`/${action}`, { action_token: token, comment, form_data: formData }, false),
}
export type { Node }
