import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AsignaturasPage from './AsignaturasPage'

// Conjunto mayor al tamaño de página para verificar el límite de 15 asignaturas.
const assignments = Array.from({ length: 16 }, (_, index) => {
  const number = String(16 - index).padStart(2, '0')
  return {
    id: number,
    nombre: `Asignatura ${number}`,
    studentIds: [],
  }
})

describe('AsignaturasPage', () => {
  afterEach(cleanup) // Desmonta la vista después de cada caso.

  // La lista debe ordenar los nombres y presentar el remanente en una segunda página.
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
    expect(screen.getAllByRole('link', { name: 'Ver portal' })[0]).toHaveAttribute(
      'href',
      '/menu/asignaturas/01',
    )
    expect(screen.queryByRole('button', { name: 'Asignatura 16' })).not.toBeInTheDocument()
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(screen.getByRole('button', { name: 'Asignatura 16' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Asignatura 01' })).not.toBeInTheDocument()
  })

  it('guarda una asignatura con alumno y ponderaciones válidas en los límites', async () => {
    const user = userEvent.setup() // Prepara entrada de datos y selección de lista.
    const onAssignmentSave = vi.fn().mockResolvedValue(undefined)
    render(
      <MemoryRouter>
        <AsignaturasPage
          students={[{
            id: 1,
            nombres: 'Ana',
            primerApellido: 'Pérez',
            segundoApellido: 'López',
            rut: '12345678-K',
            apoderado: 'Apoderado',
            telefono: '912345678',
          }]}
          assignments={[]}
          grades={[]}
          canEdit
          canEditRoster
          onAssignmentSave={onAssignmentSave}
          onAssignmentRosterSave={vi.fn().mockResolvedValue(undefined)}
          onAssignmentDelete={vi.fn().mockResolvedValue(undefined)}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    ) // La asignatura nueva debe seleccionar al menos un estudiante.

    await user.click(screen.getByRole('button', { name: 'Agregar asignatura' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre de la asignatura' }), ' Ciencias ')
    await user.clear(screen.getByRole('spinbutton', { name: 'Cantidad de notas' }))
    await user.type(screen.getByRole('spinbutton', { name: 'Cantidad de notas' }), '2')
    await user.clear(screen.getByRole('textbox', { name: 'Ponderación de la nota 1' }))
    await user.type(screen.getByRole('textbox', { name: 'Ponderación de la nota 1' }), '0')
    await user.clear(screen.getByRole('textbox', { name: 'Ponderación de la nota 2' }))
    await user.type(screen.getByRole('textbox', { name: 'Ponderación de la nota 2' }), '100')
    await user.click(screen.getByRole('checkbox', { name: 'Ana Pérez López' })) // Vincula al único alumno de prueba.
    await user.click(screen.getByRole('button', { name: 'Agregar asignatura' })) // Guarda la configuración completa.

    expect(onAssignmentSave).toHaveBeenCalledOnce() // Una configuración válida se guarda una vez.
    expect(onAssignmentSave).toHaveBeenCalledWith(
      expect.objectContaining({
        nombre: 'Ciencias',
        studentIds: [1],
        gradeCount: 2,
        gradeWeights: [0, 100],
      }),
    ) // Se permite 0% y 100% en ponderaciones siempre que sumen 100%.
  })

  it('rechaza asignaturas sin alumnos vinculados y ponderaciones fuera de rango', async () => {
    const user = userEvent.setup() // Simula el flujo normal de creación.
    const onAssignmentSave = vi.fn().mockResolvedValue(undefined)
    render(
      <MemoryRouter>
        <AsignaturasPage
          students={[{
            id: 1,
            nombres: 'Ana',
            primerApellido: 'Pérez',
            segundoApellido: 'López',
            rut: '12345678-K',
            apoderado: 'Apoderado',
            telefono: '912345678',
          }]}
          assignments={[]}
          grades={[]}
          canEdit
          canEditRoster
          onAssignmentSave={onAssignmentSave}
          onAssignmentRosterSave={vi.fn().mockResolvedValue(undefined)}
          onAssignmentDelete={vi.fn().mockResolvedValue(undefined)}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    ) // El formulario valida tanto alumnos como notas ponderadas.

    await user.click(screen.getByRole('button', { name: 'Agregar asignatura' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombre de la asignatura' }), 'Ciencias')
    await user.click(screen.getByRole('button', { name: 'Agregar asignatura' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Selecciona al menos un alumno para la asignatura.',
    ) // Una asignatura no puede guardarse sin roster.
    expect(onAssignmentSave).not.toHaveBeenCalled()

    await user.click(screen.getByRole('checkbox', { name: 'Ana Pérez López' }))
    await user.clear(screen.getByRole('textbox', { name: 'Ponderación de la nota 1' }))
    await user.type(screen.getByRole('textbox', { name: 'Ponderación de la nota 1' }), '101')
    await user.click(screen.getByRole('button', { name: 'Agregar asignatura' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Cada ponderación debe ser un porcentaje válido entre 0 y 100.',
    ) // El porcentaje máximo permitido es 100.
    expect(onAssignmentSave).not.toHaveBeenCalled() // Las entradas inválidas no se persisten.
  })
})
