export interface Condition { field: string; op: string; value: string | number | boolean | Array<string | number | boolean> }
export interface Node { step: number; name: string; type: 'OR' | 'AND'; approver_type: 'ROLE' | 'USER'; targets: Array<string | number>; condition_logic: 'AND' | 'OR'; conditions: Condition[] }
export interface Approver { id: number; name: string }
export interface SnapshotNode { step: number; template_step: number; name: string; type: 'OR' | 'AND'; approvers: Approver[] }
export interface Field { name: string; label: string; type: 'string' | 'textarea' | 'number' | 'boolean' | 'select' | 'date' | 'attachment'; required: boolean; options?: string[]; max_files?: number; max_size_mb?: number }
export interface Template { id: number; name: string; biz_type: string; priority: number; nodes: Node[]; form_schema: Field[]; is_active: boolean }
export interface FormDefinition { template_id: number; name: string; biz_type: string; fields: Field[] }
export interface AttachmentMeta { id: string; filename: string; content_type: string; size_bytes: number }
export interface Instance { id: number; template_id: number; biz_type: string; biz_id: number; title: string; applicant_id: number; form_data: Record<string, unknown>; snapshot_nodes: SnapshotNode[]; snapshot_form_schema: Field[]; current_step: number; status: string; created_at: string; updated_at: string }
export interface Task { id: number; instance_id: number; step_order: number; node_name: string; approver_id: number; status: string; comment: string | null; handled_at: string | null; created_at: string; token_expires_at?: string | null }
export interface Detail { instance: Instance; tasks: Task[]; attachments: AttachmentMeta[] }
