import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import App from './App'
import type { AppData } from './api-store'

const { getCurrentUserMock, loginMock, loadAppDataMock } = vi.hoisted(() => ({
  getCurrentUserMock: vi.fn(),
  loginMock: vi.fn(),
  loadAppDataMock: vi.fn(),
}))

vi.mock('./api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api')>()),
  getCurrentUser: getCurrentUserMock,
  login: loginMock,
}))

vi.mock('./api-store', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./api-store')>()),
  loadAppData: loadAppDataMock,
}))

describe('App', () => {
  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('muestra el dashboard con widgets de carga antes de recibir los datos', async () => {
    const user = userEvent.setup()
    const authenticatedUser = {
      id: 1,
      email: 'ana@example.com',
      firstName: 'Ana',
      lastName: 'Pérez',
      role: 'administrador' as const,
    }
    let resolveAppData: (data: AppData) => void = () => {}
    const appDataPromise = new Promise<AppData>((resolve) => {
      resolveAppData = resolve
    })

    getCurrentUserMock.mockRejectedValue(new ApiError('Sesión no iniciada.', 401))
    loginMock.mockResolvedValue(authenticatedUser)
    loadAppDataMock.mockReturnValue(appDataPromise)
    render(<App />)

    await screen.findByText('Inicia sesión')
    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'ana@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-123')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument()
    expect(screen.getAllByText('Cargando...')).toHaveLength(7)

    resolveAppData({
      students: [],
      assignments: [],
      attendanceRecords: [],
      evaluationGrades: [],
      pedagogicalSkills: [],
    })

    await waitFor(() => {
      expect(screen.getByText('Asignaturas totales').nextElementSibling).toHaveTextContent('0')
    })
    expect(screen.getByText('Aún no hay registros de asistencia.')).toBeInTheDocument()
  })
})
