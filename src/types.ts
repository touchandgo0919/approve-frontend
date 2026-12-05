export interface Condition { field: string; op: string; value: string | number | boolean | Array<string | number | boolean> }
export interface Node { step: number; name: string; type: 'OR' | 'AND'; approver_type: 'ROLE' | 'USER'; targets: Array<string | number>; condition_logic: 'AND' | 'OR'; conditions: Condition[]; form_schema?: Field[] }
export interface Approver { id: number; name: string }
export interface SnapshotNode { step: number; template_step: number; name: string; type: 'OR' | 'AND'; approvers: Approver[]; form_schema?: Field[] }
export interface Field { name: string; label: string; type: 'string' | 'textarea' | 'number' | 'boolean' | 'select' | 'radio' | 'multi_select' | 'date' | 'attachment'; required: boolean; options?: string[]; max_files?: number; max_size_mb?: number }
export type Category = 'ADMIN' | 'HR' | 'FINANCE' | 'PROJECT'
export interface InitiationPermission { mode: 'ALL' | 'RESTRICTED'; user_ids: number[]; role_codes: string[] }
export interface Template { id: number; name: string; biz_type: string; category: Category; priority: number; nodes: Node[]; form_schema: Field[]; permission_config: InitiationPermission; is_active: boolean }
export interface FormDefinition { template_id: number; name: string; biz_type: string; category: Category; fields: Field[] }
export interface AttachmentMeta { id: string; filename: string; content_type: string; size_bytes: number }
export interface Instance { id: number; template_id: number; biz_type: string; category: Category; biz_id: number; title: string; applicant_id: number; form_data: Record<string, unknown>; snapshot_nodes: SnapshotNode[]; snapshot_form_schema: Field[]; current_step: number; status: string; created_at: string; updated_at: string }
export interface Task { id: number; instance_id: number; step_order: number; node_name: string; approver_id: number; status: string; comment: string | null; action_data: Record<string, unknown>; handled_at: string | null; created_at: string; token_expires_at?: string | null }
export interface Detail { instance: Instance; tasks: Task[]; attachments: AttachmentMeta[] }
export interface ApprovalUser { id: number; name: string; department: string; email: string; dingtalk_union_id: string; is_active: boolean; role_codes: string[] }
export interface ApprovalRole { id: number; code: string; name: string; description: string; is_active: boolean; user_count: number }
export interface InstanceRow { id: number; title: string; biz_type: string; category: Category; applicant_id: number; applicant_name: string; current_node: string; status: string; created_at: string }
export interface InstancePage { items: InstanceRow[]; total: number; page: number; page_size: number }
