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

// Sustituye la API para probar el formulario y la lista sin servicios externos.
vi.mock('../api', () => apiMocks)

// La cuenta actual tiene permisos administrativos para crear usuarios gestionados.
const administrator = {
  id: 1,
  email: 'admin@example.com',
  firstName: 'Admin',
  lastName: 'User',
  role: 'administrador' as const,
}

// Asignatura disponible para comprobar la vinculación de cuentas docentes.
const assignment = {
  id: '42',
  nombre: 'Matemáticas',
  studentIds: [],
  gradeCount: 1,
  gradeWeights: [100],
}

describe('UsersPage', () => {
  afterEach(cleanup) // Limpia la página entre interacciones.

  beforeEach(() => {
    vi.clearAllMocks() // Reinicia llamadas y resultados de los mocks.
    apiMocks.getManagedUsers.mockResolvedValue([]) // Por defecto no hay cuentas existentes.
    apiMocks.createManagedUser.mockResolvedValue({}) // La creación ficticia responde exitosamente.
  })

  // Comprueba una creación docente completa con asignatura vinculada.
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

  // La lista debe poder recorrer el remanente que excede los primeros 15 registros.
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

  it('no envía cuentas vacías, parcialmente completadas o con correo inválido', async () => {
    const user = userEvent.setup() // Simula un envío de formulario con datos insuficientes.
    render(
      <MemoryRouter>
        <UsersPage user={administrator} assignments={[assignment]} onLogout={vi.fn()} />
      </MemoryRouter>,
    ) // La carga inicial termina con una lista vacía y muestra el formulario.

    await screen.findByText('No hay cuentas registradas.') // Espera a que termine el estado de carga.
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' })) // Intenta enviar todo vacío.
    expect(apiMocks.createManagedUser).not.toHaveBeenCalled() // Los campos requeridos bloquean el envío.

    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'correo-invalido')
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Ana')
    await user.type(screen.getByRole('textbox', { name: 'Apellido' }), 'Pérez')
    await user.type(screen.getByLabelText('Contraseña'), 'clave-invalida') // Cumple longitud, pero el email no.
    expect(screen.getByRole('textbox', { name: 'Correo electrónico' })).toBeInvalid() // El formato se valida en el navegador.
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(apiMocks.createManagedUser).not.toHaveBeenCalled() // No se envía ninguna cuenta con formato inválido.
  })

  it('acepta la contraseña mínima de ocho caracteres para crear una cuenta', async () => {
    const user = userEvent.setup() // Prepara un alta válida en el límite inferior de longitud.
    render(
      <MemoryRouter>
        <UsersPage user={administrator} assignments={[assignment]} onLogout={vi.fn()} />
      </MemoryRouter>,
    ) // El formulario permite completar una cuenta nueva.

    await screen.findByText('No hay cuentas registradas.') // Evita interacciones durante el estado de carga.
    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'teacher@example.com')
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), 'Ana')
    await user.type(screen.getByRole('textbox', { name: 'Apellido' }), 'Docente')
    await user.type(screen.getByLabelText('Contraseña'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    await waitFor(() => expect(apiMocks.createManagedUser).toHaveBeenCalledOnce()) // El mínimo exacto es válido.
    expect(apiMocks.createManagedUser).toHaveBeenCalledWith({
      email: 'teacher@example.com',
      firstName: 'Ana',
      lastName: 'Docente',
      role: 'consulta',
      asignaturas: [],
      password: '12345678',
    }) // El rol inicial es consulta y no envía asignaturas que no correspondan.
  })
})
