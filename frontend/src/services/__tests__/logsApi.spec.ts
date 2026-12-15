import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { fetchExecutions, fetchExecutionById, uploadLog } from '../logsApi'

describe('Logs API - historial de ejecuciones', () => {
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

  it('consulta el historial sin filtros', async () => {
    await fetchExecutions()

    const url = getRequestedUrl()

    expect(url.pathname).toBe('/api/v1/logs')
    expect(url.searchParams.get('page')).toBe('1')
    expect(url.searchParams.get('page_size')).toBe('10')
    expect(url.searchParams.has('node_name')).toBe(false)
    expect(url.searchParams.has('result')).toBe(false)
  })

  it('filtra las ejecuciones por nodo y resultado', async () => {
    await fetchExecutions(1, 10, {
      nodeName: ' NODE0001 ',
      result: 'PASS',
    })

    const url = getRequestedUrl()

    expect(url.searchParams.get('node_name')).toBe('NODE0001')
    expect(url.searchParams.get('result')).toBe('PASS')
  })

  it('consulta una ejecución por ID', async () => {
    await fetchExecutionById(1)

    const url = getRequestedUrl()

    expect(url.pathname).toBe('/api/v1/logs/1')
  })

  it('sube un log utilizando CSRF y FormData', async () => {
    const file = new File(['contenido de prueba'], 'NODE9007_pass.log', { type: 'text/plain' })

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          csrf_token: 'test-csrf-token',
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          id: 10,
          filename: file.name,
          node_name: 'NODE9007',
          result: 'PASS',
          saved: true,
        }),
      } as Response)

    const response = await uploadLog(file)

    expect(response.saved).toBe(true)
    expect(response.node_name).toBe('NODE9007')
    expect(fetchMock).toHaveBeenCalledTimes(2)

    const url = getRequestedUrl()
    expect(url.pathname).toBe('/api/v1/logs/upload')

    const options = fetchMock.mock.calls[1]?.[1]

    expect(options?.method).toBe('POST')
    expect(options?.headers).toEqual({
      'X-CSRF-Token': 'test-csrf-token',
    })

    expect(options?.body).toBeInstanceOf(FormData)

    const formData = options?.body as FormData
    expect(formData.get('file')).toBe(file)
  })

  it('rechaza archivos con extensión no permitida', async () => {
    const file = new File(['contenido'], 'archivo.exe')

    await expect(uploadLog(file)).rejects.toThrow('El archivo debe tener un nombre válido')

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('rechaza archivos vacíos', async () => {
    const file = new File([], 'empty.log')

    await expect(uploadLog(file)).rejects.toThrow('El archivo está vacío')

    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('informa cuando un log ya existe', async () => {
    const file = new File(['contenido'], 'duplicate.log')

    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          csrf_token: 'test-csrf-token',
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: async () => ({
          detail: 'A log with this SHA-256 already exists',
        }),
      } as Response)

    await expect(uploadLog(file)).rejects.toThrow('A log with this SHA-256 already exists')

    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
