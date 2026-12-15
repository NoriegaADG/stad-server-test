import { apiRequest } from './authApi'

export type DashboardPeriod = 7 | 30 | 90

export interface DashboardFilters {
  nodeName?: string
  periodDays?: DashboardPeriod
}

function appendPeriod(params: URLSearchParams, periodDays?: DashboardPeriod): void {
  if (!periodDays) return

  const now = new Date()
  const start = new Date(now)

  start.setUTCHours(0, 0, 0, 0)
  start.setUTCDate(start.getUTCDate() - (periodDays - 1))

  params.set('started_from', start.toISOString())
  params.set('started_to', now.toISOString())
}

function appendNodeName(params: URLSearchParams, nodeName?: string): void {
  const name = nodeName?.trim()

  if (name) {
    params.set('node_name', name)
  }
}

export interface DashboardSummary {
  total_executions: number
  pass_count: number
  fail_count: number
  error_count: number
  incomplete_count: number
  success_rate_percent: number
  average_duration_seconds: number | null
}

export async function fetchDashboardSummary(
  filters: DashboardFilters = {},
): Promise<DashboardSummary> {
  const params = new URLSearchParams()

  appendPeriod(params, filters.periodDays)
  appendNodeName(params, filters.nodeName)

  const query = params.toString()

  const url = query ? `/api/v1/dashboard/summary?${query}` : '/api/v1/dashboard/summary'

  return apiRequest<DashboardSummary>(url, {
    cache: 'no-store',
  })
}

export interface NodeStatistics {
  node_name: string
  total_executions: number
  pass_count: number
  fail_count: number
  error_count: number
  incomplete_count: number
  success_rate_percent: number
  average_duration_seconds: number | null
}

export interface NodeStatisticsPage {
  items: NodeStatistics[]
  total_nodes: number
  page: number
  page_size: number
}

export async function fetchDashboardNodes(
  page = 1,
  pageSize = 10,
  filters: DashboardFilters = {},
): Promise<NodeStatisticsPage> {
  const params = new URLSearchParams({
    page: String(page),
    page_size: String(pageSize),
  })

  appendPeriod(params, filters.periodDays)
  appendNodeName(params, filters.nodeName)

  return apiRequest<NodeStatisticsPage>(`/api/v1/dashboard/nodes?${params.toString()}`, {
    cache: 'no-store',
  })
}

export interface DailyTrend {
  day: string
  total_executions: number
  pass_count: number
  fail_count: number
  error_count: number
  incomplete_count: number
  success_rate_percent: number
}

export interface DailyTrendPage {
  items: DailyTrend[]
  total_days: number
  page: number
  page_size: number
}

export async function fetchDashboardTrends(
  filters: DashboardFilters = {},
): Promise<DailyTrendPage> {
  const periodDays = filters.periodDays ?? 30

  const params = new URLSearchParams({
    page: '1',
    page_size: String(periodDays),
  })

  appendPeriod(params, periodDays)
  appendNodeName(params, filters.nodeName)

  return apiRequest<DailyTrendPage>(`/api/v1/dashboard/trends?${params.toString()}`, {
    cache: 'no-store',
  })
}
