import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import UsersPage from './UsersPage'

const apiMocks = vi.hoisted(() => ({
  createManagedUser: vi.fn(),
  deleteManagedUser: vi.fn(),
  getManagedUsers: vi.fn(),
  updateManagedUser: vi.fn(),
}))

vi.mock('../api', () => apiMocks)

const administrator = {
  id: 1,
  email: 'admin@example.com',
  firstName: 'Admin',
  lastName: 'User',
  role: 'administrador' as const,
}

const assignment = {
  id: '42',
  nombre: 'Matemáticas',
  studentIds: [],
  gradeCount: 1,
  gradeWeights: [100],
}

describe('UsersPage', () => {
  afterEach(cleanup)

  beforeEach(() => {
    vi.clearAllMocks()
    apiMocks.getManagedUsers.mockResolvedValue([])
    apiMocks.createManagedUser.mockResolvedValue({})
  })

  it('creates a Django account with selected role and assigned subjects', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <UsersPage
          user={administrator}
          assignments={[assignment]}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    )

    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'teacher@example.com')
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Ana')
    await user.type(screen.getByRole('textbox', { name: 'Apellido' }), 'Profesora')
    await user.selectOptions(screen.getByRole('combobox', { name: 'Rol' }), 'profesor')
    await user.selectOptions(
      screen.getByRole('listbox', { name: 'Asignaturas asignadas' }),
      '42',
    )
    await user.type(screen.getByLabelText('Contraseña'), 'strong-password-2026!')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    await waitFor(() => expect(apiMocks.createManagedUser).toHaveBeenCalledOnce())
    expect(apiMocks.createManagedUser).toHaveBeenCalledWith({
      email: 'teacher@example.com',
      firstName: 'Ana',
      lastName: 'Profesora',
      role: 'profesor',
      asignaturas: [42],
      password: 'strong-password-2026!',
    })
    await waitFor(() => expect(apiMocks.getManagedUsers).toHaveBeenCalledTimes(2))
  })

  it('paginates registered accounts in groups of 15', async () => {
    const user = userEvent.setup()
    apiMocks.getManagedUsers.mockResolvedValue(
      Array.from({ length: 16 }, (_, index) => ({
        id: index + 10,
        email: `user${index + 1}@example.com`,
        firstName: `User ${index + 1}`,
        lastName: 'Test',
        role: 'consulta',
        asignaturas: [],
        isSuperuser: false,
      })),
    )

    render(
      <MemoryRouter>
        <UsersPage
          user={administrator}
          assignments={[assignment]}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    )

    expect(await screen.findByText('user15@example.com')).toBeInTheDocument()
    expect(screen.queryByText('user16@example.com')).not.toBeInTheDocument()
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(screen.getByText('user16@example.com')).toBeInTheDocument()
    expect(screen.queryByText('user1@example.com')).not.toBeInTheDocument()
  })
})
