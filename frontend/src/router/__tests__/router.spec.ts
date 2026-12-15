import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

import router from '../index'
import { useAuthStore } from '../../stores/auth'
import type { CurrentUser } from '../../services/authApi'

describe('Router - autenticación y permisos', () => {
  function signInAs(role: CurrentUser['role'], mustChangePassword = false) {
    const authStore = useAuthStore()

    authStore.user = {
      id: 1,
      email: 'test@stad.local',
      full_name: 'Usuario de pruebas',
      role,
      is_active: true,
      must_change_password: mustChangePassword,
    }
  }

  beforeEach(async () => {
    setActivePinia(createPinia())

    const authStore = useAuthStore()

    authStore.user = null
    authStore.checkingSession = false

    await router.replace('/login')
  })

  it.each(['/dashboard', '/executions', '/admin/audit'])(
    'redirige al login si no hay sesión: %s',
    async (path) => {
      await router.push(path)

      expect(router.currentRoute.value.name).toBe('login')
      expect(router.currentRoute.value.query.redirect).toBe(path)
    },
  )

  it.each(['VIEWER', 'ENGINEER'] as const)('impide a %s acceder a auditoría', async (role) => {
    signInAs(role)

    await router.push('/admin/audit')

    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  it.each(['VIEWER', 'ENGINEER'] as const)('impide a %s administrar usuarios', async (role) => {
    signInAs(role)

    await router.push('/admin/users')

    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  it('permite a ADMIN acceder a pantallas administrativas', async () => {
    signInAs('ADMIN')

    await router.push('/admin/audit')

    expect(router.currentRoute.value.name).toBe('admin-audit')

    await router.push('/admin/users')

    expect(router.currentRoute.value.name).toBe('admin-users')
  })

  it('permite a VIEWER consultar las ejecuciones', async () => {
    signInAs('VIEWER')

    await router.push('/executions')

    expect(router.currentRoute.value.name).toBe('executions')
  })

  it('obliga a cambiar la contraseña antes de entrar', async () => {
    signInAs('ADMIN', true)

    await router.push('/dashboard')

    expect(router.currentRoute.value.name).toBe('change-password')
  })

  it('redirige al dashboard cuando un usuario autenticado abre login', async () => {
    signInAs('ENGINEER')

    await router.push('/dashboard')
    await router.push('/login')

    expect(router.currentRoute.value.name).toBe('dashboard')
  })
})
