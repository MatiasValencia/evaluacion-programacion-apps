import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AsistenciaPage from './AsistenciaPage'
import type { Student } from './AlumnosPage'

const students: Student[] = Array.from({ length: 16 }, (_, index) => {
  const number = String(16 - index).padStart(2, '0')
  return {
    id: Number(number),
    nombres: `Alumno ${number}`,
    primerApellido: `Apellido ${number}`,
    segundoApellido: 'Prueba',
    rut: `${number}-9`,
    apoderado: 'Apoderado',
    telefono: `1234567${number}`,
  }
})

const assignment = {
  id: 'assignment-1',
  nombre: 'Matemáticas',
  studentIds: students.map(({ id }) => id),
}

const record = {
  id: 'record-1',
  assignmentId: assignment.id,
  assignmentName: assignment.nombre,
  date: '30/11/2026',
  startTime: '08:00',
  endTime: '09:00',
  students: students.map((student) => ({
    studentId: student.id,
    studentName: `${student.nombres} ${student.primerApellido} ${student.segundoApellido}`,
    present: true,
  })),
}

describe('AsistenciaPage', () => {
  afterEach(cleanup)

  it('orders present students by first surname and paginates after 15 items', async () => {
    const user = userEvent.setup()
    render(
      <MemoryRouter initialEntries={['/menu/asistencia']}>
        <AsistenciaPage
          students={students}
          assignments={[assignment]}
          records={[record]}
          canEdit={false}
          onRecordSave={vi.fn()}
          onRecordDelete={vi.fn()}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: /Matemáticas/ }))
    await user.click(screen.getByRole('button', { name: /30\/11\/2026/ }))

    const presentList = screen.getByRole('heading', { name: /Alumnos presentes/ })
      .parentElement?.querySelector('ul')
    const visibleNames = Array.from(presentList?.querySelectorAll('li') ?? [])
    expect(visibleNames).toHaveLength(15)
    expect(visibleNames[0]).toHaveTextContent('Alumno 01 Apellido 01 Prueba')
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(screen.getByText('Alumno 16 Apellido 16 Prueba')).toBeInTheDocument()
  })
})
