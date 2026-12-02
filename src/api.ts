import type { Detail, Field, Instance, Node, SnapshotNode, Template } from './types'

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
  session: () => request<{ id: number; admin: boolean }>('/session'),
  login: (password: string) => post<{ id: number; admin: boolean }>('/session', { password }, false),
  logout: () => request<{ logged_out: boolean }>('/session', { method: 'DELETE' }, false),
  fields: (bizType: string) => request<Field[]>(`/fields?biz_type=${encodeURIComponent(bizType)}`),
  templates: () => request<Template[]>('/templates'),
  saveTemplate: (template: Omit<Template, 'id'> & { id?: number }) => request<Template>(template.id ? `/templates/${template.id}` : '/templates', { method: template.id ? 'PUT' : 'POST', body: JSON.stringify(template) }),
  preview: (bizType: string, formData: Record<string, unknown>) => post<{ snapshot_nodes: SnapshotNode[] }>('/preview', { biz_type: bizType, form_data: formData }),
  start: (input: { biz_type: string; biz_id: number; title: string; form_data: Record<string, unknown> }) => post<Instance>('/start', input),
  detail: (id: number) => request<Detail>(`/instances/${id}`),
  refresh: (taskId: number) => post<{ url: string }>(`/tasks/${taskId}/refresh-token`, {}),
  cancel: (id: number) => post<Detail>('/cancel', { instance_id: id }),
  quick: (token: string) => request<{ detail: Detail; task: { id: number }; fields?: Field[] }>(`/quick/${encodeURIComponent(token)}`, {}, false),
  act: (action: 'approve' | 'reject', token: string, comment: string) => post<Detail>(`/${action}`, { action_token: token, comment }, false),
}
export type { Node }
