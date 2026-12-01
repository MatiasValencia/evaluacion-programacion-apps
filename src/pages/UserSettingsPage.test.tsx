import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import UserSettingsPage from './UserSettingsPage'
import type { AppUser, UserProfileChanges } from '../api'

// Usuario base que representa los datos cargados al abrir la configuración.
const account: AppUser = {
  id: 3,
  email: 'ana@example.com',
  firstName: 'Ana',
  lastName: 'Pérez',
  role: 'administrador',
}

// Monta la ruta y permite verificar la navegación posterior a un guardado.
const renderPage = (onUserUpdate: (changes: UserProfileChanges) => Promise<AppUser>) => {
  const user = userEvent.setup() // Interacciones asíncronas equivalentes a las del navegador.
  render(
    <MemoryRouter initialEntries={['/menu/configurar-usuario']}>
      <Routes>
        <Route
          path="/menu/configurar-usuario"
          element={
            <UserSettingsPage
              user={account}
              onUserUpdate={onUserUpdate}
              onLogout={vi.fn()}
            />
          }
        />
        <Route path="/menu" element={<p>Dashboard de usuario</p>} />
      </Routes>
    </MemoryRouter>,
  )
  return user
}

describe('UserSettingsPage', () => {
  afterEach(cleanup) // Limpia el renderizado de cada escenario.

  it('guarda los cambios personales sin enviar una contraseña nueva', async () => {
    const onUserUpdate = vi.fn<(changes: UserProfileChanges) => Promise<AppUser>>()
      .mockResolvedValue(account)
    const user = renderPage(onUserUpdate) // Inicializa el formulario con la cuenta actual.

    await user.clear(screen.getByRole('textbox', { name: 'Nombre' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre' }), '  Ana María  ')
    await user.clear(screen.getByRole('textbox', { name: 'Correo electrónico' }))
    await user.type(screen.getByRole('textbox', { name: 'Correo electrónico' }), 'nueva@example.com')
    await user.type(screen.getByLabelText('Contraseña actual'), 'clave-actual')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(onUserUpdate).toHaveBeenCalledOnce()) // Espera la operación asíncrona.
    expect(onUserUpdate).toHaveBeenCalledWith({
      firstName: '  Ana María  ',
      lastName: 'Pérez',
      email: 'nueva@example.com',
      currentPassword: 'clave-actual',
      newPassword: '',
    }) // El formulario envía los campos actualizados y deja vacía la contraseña no modificada.
    expect(await screen.findByText('Dashboard de usuario')).toBeInTheDocument() // El éxito vuelve al dashboard.
  })

  it('rechaza contraseñas nuevas menores a ocho caracteres', async () => {
    const onUserUpdate = vi.fn<(changes: UserProfileChanges) => Promise<AppUser>>()
      .mockResolvedValue(account)
    const user = renderPage(onUserUpdate) // Abre la configuración con los datos actuales.

    await user.type(screen.getByLabelText('Contraseña actual'), 'clave-actual')
    await user.type(screen.getByLabelText('Nueva contraseña'), '1234567')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'La contraseña nueva debe tener al menos 8 caracteres.',
    ) // La validación aplica el límite mínimo indicado por la interfaz.
    expect(onUserUpdate).not.toHaveBeenCalled()
  })

  it('acepta una contraseña nueva de exactamente ocho caracteres', async () => {
    const onUserUpdate = vi.fn<(changes: UserProfileChanges) => Promise<AppUser>>()
      .mockResolvedValue(account)
    const user = renderPage(onUserUpdate) // Usa el límite mínimo declarado por el formulario.

    await user.type(screen.getByLabelText('Contraseña actual'), 'clave-anterior')
    await user.type(screen.getByLabelText('Nueva contraseña'), '12345678')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(onUserUpdate).toHaveBeenCalledOnce()) // El mínimo exacto no se rechaza.
    expect(onUserUpdate.mock.calls[0][0].newPassword).toBe('12345678') // La clave nueva se entrega íntegra al servicio.
  })

  it('rechaza una contraseña nueva igual a la contraseña actual', async () => {
    const onUserUpdate = vi.fn<(changes: UserProfileChanges) => Promise<AppUser>>()
      .mockResolvedValue(account)
    const user = renderPage(onUserUpdate) // No se requiere iniciar una petición para esta validación.

    await user.type(screen.getByLabelText('Contraseña actual'), 'misma-clave-123')
    await user.type(screen.getByLabelText('Nueva contraseña'), 'misma-clave-123')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'La contraseña nueva debe ser distinta de la contraseña actual.',
    ) // La nueva contraseña debe cambiar las credenciales existentes.
    expect(onUserUpdate).not.toHaveBeenCalled()
  })

  it('no envía un correo con formato inválido', async () => {
    const onUserUpdate = vi.fn<(changes: UserProfileChanges) => Promise<AppUser>>()
      .mockResolvedValue(account)
    const user = renderPage(onUserUpdate) // El correo inicial es válido y se reemplaza por un formato incorrecto.

    const email = screen.getByRole('textbox', { name: 'Correo electrónico' })
    await user.clear(email)
    await user.type(email, 'correo-invalido')
    expect(email).toBeInvalid() // La validación nativa del tipo email detecta el formato.
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(onUserUpdate).not.toHaveBeenCalled() // No se envían datos que el navegador marca como inválidos.
  })

  it('muestra el error del servicio y conserva los datos en pantalla', async () => {
    const onUserUpdate = vi.fn<(changes: UserProfileChanges) => Promise<AppUser>>()
      .mockRejectedValue(new Error('No se pudo actualizar el perfil.'))
    const user = renderPage(onUserUpdate) // Simula que el servicio remoto rechaza el cambio.

    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No se pudo actualizar el perfil.',
    ) // El error se muestra en lugar de simular un guardado exitoso.
    expect(screen.getByRole('textbox', { name: 'Correo electrónico' })).toHaveValue(account.email) // La vista permanece en el formulario.
  })
})
