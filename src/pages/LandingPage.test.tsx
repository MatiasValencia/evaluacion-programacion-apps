import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LandingPage from './LandingPage'

// Renderiza el acceso y registra un destino visible para comprobar la navegación.
const renderPage = (
  onLogin: (email: string, password: string) => Promise<void>,
  onRegister: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
  ) => Promise<void>,
) => {
  const user = userEvent.setup() // Inicializa las interacciones de formularios.
  render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<LandingPage onLogin={onLogin} onRegister={onRegister} />} />
        <Route path="/menu" element={<p>Dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  )
  return user
}

describe('LandingPage', () => {
  afterEach(cleanup) // Asegura que cada prueba comience sin una página anterior.

  it('envía credenciales válidas y navega al dashboard', async () => {
    const onLogin = vi.fn<(email: string, password: string) => Promise<void>>()
      .mockResolvedValue(undefined)
    const user = renderPage(onLogin, vi.fn().mockResolvedValue(undefined))

    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), '  ana@example.com  ')
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-123')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    await waitFor(() => expect(onLogin).toHaveBeenCalledOnce()) // Espera el resultado asíncrono de acceso.
    expect(onLogin).toHaveBeenCalledWith('ana@example.com', 'clave-segura-123') // El correo se recorta y la contraseña se conserva.
    expect(await screen.findByText('Dashboard')).toBeInTheDocument() // El acceso exitoso redirige al menú.
  })

  it('muestra el rechazo de credenciales sin navegar', async () => {
    const onLogin = vi.fn<(email: string, password: string) => Promise<void>>()
      .mockRejectedValue(new Error('Credenciales incorrectas.'))
    const user = renderPage(onLogin, vi.fn().mockResolvedValue(undefined))

    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'ana@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'incorrecta-123')
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Credenciales incorrectas.') // El error del servicio queda visible.
    expect(screen.queryByText('Dashboard')).not.toBeInTheDocument() // Un fallo no debe aparentar una sesión iniciada.
  })

  it('bloquea el envío de acceso con campos vacíos o correo inválido', async () => {
    const onLogin = vi.fn<(email: string, password: string) => Promise<void>>()
      .mockResolvedValue(undefined)
    const user = renderPage(onLogin, vi.fn().mockResolvedValue(undefined))

    const email = screen.getByRole('textbox', { name: 'Correo electrónico' })
    const password = screen.getByLabelText('Contraseña')
    expect(email).toBeInvalid() // El correo requerido inicia vacío.
    expect(password).toBeInvalid() // La contraseña requerida también inicia vacía.
    await user.type(email, 'no-es-correo')
    await user.type(password, 'alguna-clave')
    expect(email).toBeInvalid() // Un valor que no es una dirección de correo tampoco es aceptado.
    await user.click(screen.getByRole('button', { name: 'Iniciar sesión' }))

    expect(onLogin).not.toHaveBeenCalled() // La validación del navegador impide enviar valores incompletos/incorrectos.
  })

  it('rechaza una contraseña de registro menor a ocho caracteres', async () => {
    const onRegister = vi.fn().mockResolvedValue(undefined)
    const user = renderPage(vi.fn().mockResolvedValue(undefined), onRegister)
    await user.click(screen.getByRole('link', { name: 'Crea una aquí' })) // Abre el formulario para crear una cuenta.

    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'ana@example.com')
    await user.type(screen.getByLabelText('Contraseña'), '1234567')
    await user.type(screen.getByLabelText('Repite la contraseña'), '1234567')
    expect(screen.getByLabelText('Contraseña')).toHaveAttribute('minlength', '8') // El formulario declara el mínimo requerido de ocho caracteres.
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(onRegister).not.toHaveBeenCalled() // El navegador no envía una clave que no alcanza el mínimo.
  })

  it('muestra un error cuando las contraseñas de registro no coinciden', async () => {
    const onRegister = vi.fn().mockResolvedValue(undefined)
    const user = renderPage(vi.fn().mockResolvedValue(undefined), onRegister)
    await user.click(screen.getByRole('link', { name: 'Crea una aquí' })) // Cambia del acceso al registro.

    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'ana@example.com')
    await user.type(screen.getByLabelText('Contraseña'), 'clave-segura-123')
    await user.type(screen.getByLabelText('Repite la contraseña'), 'otra-clave-123')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Las contraseñas no coinciden.') // La discrepancia se explica sin llamar al servidor.
    expect(onRegister).not.toHaveBeenCalled()
  })

  it('crea una cuenta con la longitud mínima permitida para la contraseña', async () => {
    const onRegister = vi.fn().mockResolvedValue(undefined)
    const user = renderPage(vi.fn().mockResolvedValue(undefined), onRegister)
    await user.click(screen.getByRole('link', { name: 'Crea una aquí' })) // Abre el formulario de registro.

    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'ana@example.com')
    await user.type(screen.getByLabelText('Contraseña'), '12345678')
    await user.type(screen.getByLabelText('Repite la contraseña'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }))

    await waitFor(() => expect(onRegister).toHaveBeenCalledOnce()) // Ocho caracteres exactos son válidos.
    expect(onRegister).toHaveBeenCalledWith('ana@example.com', '12345678', '', '') // Los nombres son opcionales en este formulario.
  })
})
