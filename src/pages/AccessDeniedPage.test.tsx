import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AccessDeniedPage from './AccessDeniedPage'

describe('AccessDeniedPage', () => {
  afterEach(cleanup) // Limpia el DOM para que cada caso empiece sin renderizados previos.

  it('informa que la cuenta no tiene permisos de administrador', () => {
    render(<AccessDeniedPage onLogout={vi.fn()} />) // Renderiza la vista con un cierre de sesión simulado.

    expect(screen.getByRole('heading', { name: 'Acceso denegado' })).toBeInTheDocument() // El título comunica el resultado esperado.
    expect(screen.getByText(/no tiene permisos de administrador/i)).toBeInTheDocument() // La explicación indica por qué se bloqueó el acceso.
  })

  it('solicita cerrar la sesión al pulsar el botón', async () => {
    const user = userEvent.setup() // Inicializa las interacciones reales del usuario.
    const onLogout = vi.fn() // Permite verificar que se invoca la acción de salida.
    render(<AccessDeniedPage onLogout={onLogout} />) // Monta la página con la acción controlada por la prueba.

    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' })) // Pulsa el único control disponible.

    expect(onLogout).toHaveBeenCalledOnce() // La página delega el cierre de sesión una vez.
  })
})
