import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { signIn, signOut, fetchCurrentUser, updatePassword } from '../authApi'

describe('Auth API - seguridad y sesiones', () => {
  const fetchMock = vi.fn<typeof fetch>()

  beforeEach(() => {
    fetchMock.mockReset()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('inicia sesión utilizando CSRF y cookies', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          csrf_token: 'csrf-test-token',
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: 'Login successful',
          must_change_password: false,
        }),
      } as Response)

    await signIn('admin@stad.local', 'TestPassword123!')

    expect(fetchMock).toHaveBeenCalledTimes(2)

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/auth/csrf')

    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/auth/login')

    const options = fetchMock.mock.calls[1]?.[1]

    expect(options?.method).toBe('POST')
    expect(options?.credentials).toBe('same-origin')

    expect(options?.headers).toEqual({
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'csrf-test-token',
    })

    expect(JSON.parse(String(options?.body))).toEqual({
      email: 'admin@stad.local',
      password: 'TestPassword123!',
    })
  })

  it('consulta la sesión actual mediante cookies', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 1,
        email: 'admin@stad.local',
        full_name: 'STAD Admin',
        role: 'ADMIN',
        is_active: true,
        must_change_password: false,
      }),
    } as Response)

    const user = await fetchCurrentUser()

    expect(user.role).toBe('ADMIN')

    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/v1/auth/me')

    expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
      credentials: 'same-origin',
    })
  })

  it('cierra sesión utilizando protección CSRF', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          csrf_token: 'logout-csrf',
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: 'Logged out',
        }),
      } as Response)

    await signOut()

    expect(fetchMock).toHaveBeenCalledTimes(2)

    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/auth/logout')

    expect(fetchMock.mock.calls[1]?.[1]).toMatchObject({
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'X-CSRF-Token': 'logout-csrf',
      },
    })
  })

  it('protege el cambio de contraseña con CSRF', async () => {
    fetchMock
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          csrf_token: 'password-csrf',
        }),
      } as Response)
      .mockResolvedValueOnce({
        ok: true,
        json: async () => ({
          message: 'Password changed',
          login_required: true,
        }),
      } as Response)

    await updatePassword('OldPassword123!', 'NewPassword456!')

    expect(fetchMock.mock.calls[1]?.[0]).toBe('/api/v1/auth/change-password')

    const options = fetchMock.mock.calls[1]?.[1]

    expect(options?.method).toBe('POST')

    expect(options?.headers).toEqual({
      'Content-Type': 'application/json',
      'X-CSRF-Token': 'password-csrf',
    })

    expect(JSON.parse(String(options?.body))).toEqual({
      current_password: 'OldPassword123!',
      new_password: 'NewPassword456!',
    })
  })

  it('detecta una sesión vencida con HTTP 401', async () => {
    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 401,
      json: async () => ({
        detail: 'Invalid or expired session',
      }),
    } as Response)

    await expect(fetchCurrentUser()).rejects.toThrow('Invalid or expired session')

    expect(fetchMock).toHaveBeenCalledTimes(1)
  })
})
