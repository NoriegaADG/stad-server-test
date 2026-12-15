import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchAuditLogs } from '../auditApi'

describe('Audit API - registros de auditoría', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()

    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        items: [],
        total: 0,
        page: 1,
        page_size: 10,
      }),
    } as Response)

    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  function getRequestedUrl(): URL {
    const path = fetchMock.mock.lastCall?.[0]

    expect(path).toBeDefined()

    return new URL(String(path), 'http://localhost')
  }

  it('consulta eventos sin filtros', async () => {
    await fetchAuditLogs()

    const url = getRequestedUrl()

    expect(url.pathname).toBe('/api/v1/audit-logs')
    expect(url.searchParams.get('page')).toBe('1')
    expect(url.searchParams.get('page_size')).toBe('10')
    expect(url.searchParams.has('action')).toBe(false)
    expect(url.searchParams.has('user_id')).toBe(false)
  })

  it('filtra por acción e ID de usuario', async () => {
    await fetchAuditLogs(1, 10, {
      action: ' LOGIN_SUCCESS ',
      userId: 1,
    })

    const url = getRequestedUrl()

    expect(url.searchParams.get('action')).toBe('LOGIN_SUCCESS')
    expect(url.searchParams.get('user_id')).toBe('1')
  })

  it('consulta la segunda página con 25 registros', async () => {
    await fetchAuditLogs(2, 25)

    const url = getRequestedUrl()

    expect(url.searchParams.get('page')).toBe('2')
    expect(url.searchParams.get('page_size')).toBe('25')

    expect(fetchMock.mock.lastCall?.[1]).toMatchObject({
      cache: 'no-store',
      credentials: 'same-origin',
    })
  })

  it('informa cuando el servidor rechaza el acceso', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({
        detail: 'Forbidden',
      }),
    } as Response)

    await expect(fetchAuditLogs()).rejects.toThrow('Forbidden')

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
