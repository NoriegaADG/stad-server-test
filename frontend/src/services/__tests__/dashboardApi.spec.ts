import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchDashboardSummary, fetchDashboardNodes, fetchDashboardTrends } from '../dashboardApi'

describe('Dashboard API - filtros', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-10T12:00:00Z'))

    fetchMock.mockReset()
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ items: [] }),
    } as Response)

    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  function getRequestedUrl(): URL {
    const path = fetchMock.mock.lastCall?.[0]

    expect(path).toBeDefined()

    return new URL(String(path), 'http://localhost')
  }

  it('filtra el resumen por servidor y 7 días', async () => {
    await fetchDashboardSummary({
      nodeName: 'NODE0001',
      periodDays: 7,
    })

    const url = getRequestedUrl()

    expect(url.pathname).toBe('/api/v1/dashboard/summary')

    expect(url.searchParams.get('node_name')).toBe('NODE0001')

    expect(url.searchParams.get('started_from')).toBe('2026-12-04T00:00:00.000Z')

    expect(url.searchParams.get('started_to')).toBe('2026-12-10T12:00:00.000Z')
  })

  it('consulta los nodos con paginación y período', async () => {
    await fetchDashboardNodes(2, 10, {
      periodDays: 30,
    })

    const url = getRequestedUrl()

    expect(url.searchParams.get('page')).toBe('2')
    expect(url.searchParams.get('page_size')).toBe('10')
    expect(url.searchParams.has('started_from')).toBe(true)
  })

  it('consulta tendencias por servidor durante 90 días', async () => {
    await fetchDashboardTrends({
      nodeName: 'NODE0001',
      periodDays: 90,
    })

    const url = getRequestedUrl()

    expect(url.pathname).toBe('/api/v1/dashboard/trends')

    expect(url.searchParams.get('node_name')).toBe('NODE0001')

    expect(url.searchParams.get('page_size')).toBe('90')
  })

  it('utiliza 30 días por defecto en las tendencias', async () => {
    await fetchDashboardTrends()

    const url = getRequestedUrl()

    expect(url.searchParams.get('page_size')).toBe('30')

    expect(url.searchParams.has('node_name')).toBe(false)
  })

  it('filtra las estadísticas de nodos por nombre', async () => {
    await fetchDashboardNodes(1, 10, {
      nodeName: ' NODE0001 ',
      periodDays: 90,
    })

    const url = getRequestedUrl()

    expect(url.pathname).toBe('/api/v1/dashboard/nodes')
    expect(url.searchParams.get('node_name')).toBe('NODE0001')
    expect(url.searchParams.get('page')).toBe('1')
    expect(url.searchParams.get('page_size')).toBe('10')
    expect(url.searchParams.has('started_from')).toBe(true)
  })
})
