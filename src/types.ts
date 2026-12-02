export interface Condition { field: string; op: string; value: string | number | boolean | Array<string | number | boolean> }
export interface Node { step: number; name: string; type: 'OR' | 'AND'; approver_type: 'ROLE' | 'USER'; targets: Array<string | number>; condition_logic: 'AND' | 'OR'; conditions: Condition[] }
export interface Approver { id: number; name: string }
export interface SnapshotNode { step: number; template_step: number; name: string; type: 'OR' | 'AND'; approvers: Approver[] }
export interface Template { id: number; name: string; biz_type: string; priority: number; nodes: Node[]; is_active: boolean }
export interface Field { name: string; label: string; type: 'number' | 'string' | 'boolean' }
export interface Instance { id: number; template_id: number; biz_type: string; biz_id: number; title: string; applicant_id: number; form_data: Record<string, unknown>; snapshot_nodes: SnapshotNode[]; current_step: number; status: string; created_at: string; updated_at: string }
export interface Task { id: number; instance_id: number; step_order: number; node_name: string; approver_id: number; status: string; comment: string | null; handled_at: string | null; created_at: string; token_expires_at?: string | null }
export interface Detail { instance: Instance; tasks: Task[] }
