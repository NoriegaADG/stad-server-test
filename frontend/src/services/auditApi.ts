import { apiRequest } from './authApi'

export interface AuditLog {
  id: number
  user_id: number | null
  action: string
  entity_type: string | null
  entity_id: string | null
  ip_address: string | null
  details: Record<string, unknown>
  created_at: string
}

export interface AuditLogPage {
  items: AuditLog[]
  total: number
  page: number
  page_size: number
}

export interface AuditFilters {
  action?: string
  userId?: number
}

export async function fetchAuditLogs(
  page = 1,
  pageSize = 10,
  filters: AuditFilters = {},
): Promise<AuditLogPage> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })

  const action = filters.action?.trim()

  if (action) {
    params.set('action', action)
  }

  if (filters.userId !== undefined) {
    params.set('user_id', String(filters.userId))
  }

  return apiRequest<AuditLogPage>(`/api/v1/audit-logs?${params.toString()}`, {
    cache: 'no-store',
  })
}
