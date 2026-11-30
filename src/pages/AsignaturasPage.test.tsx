import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AsignaturasPage from './AsignaturasPage'

const assignments = Array.from({ length: 16 }, (_, index) => {
  const number = String(16 - index).padStart(2, '0')
  return {
    id: number,
    nombre: `Asignatura ${number}`,
    studentIds: [],
  }
})

describe('AsignaturasPage', () => {
  afterEach(cleanup)

  it('orders assignments alphabetically and paginates after 15 items', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter>
        <AsignaturasPage
          students={[]}
          assignments={assignments}
          grades={[]}
          canEdit={false}
          canEditRoster={false}
          onAssignmentSave={vi.fn()}
          onAssignmentRosterSave={vi.fn()}
          onAssignmentDelete={vi.fn()}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: 'Asignatura 01' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Asignatura 16' })).not.toBeInTheDocument()
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(screen.getByRole('button', { name: 'Asignatura 16' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Asignatura 01' })).not.toBeInTheDocument()
  })
})
