import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AlumnosPage, { type Student } from './AlumnosPage'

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

describe('AlumnosPage', () => {
  afterEach(cleanup)

  it('orders students by first surname and paginates after 15 items', async () => {
    const user = userEvent.setup()
    const { container } = render(
      <MemoryRouter initialEntries={['/menu/alumnos']}>
        <AlumnosPage
          students={students}
          canEdit={false}
          canEditSkills={false}
          pedagogicalSkills={[]}
          onSkillDelete={vi.fn()}
          onStudentSave={vi.fn()}
          onStudentDelete={vi.fn()}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    )

    const visibleNames = Array.from(
      container.querySelectorAll('.student-row .student-name'),
      (element) => element.textContent,
    )
    expect(visibleNames).toHaveLength(15)
    expect(visibleNames[0]).toBe('Alumno 01 Apellido 01 Prueba')
    expect(visibleNames[14]).toBe('Alumno 15 Apellido 15 Prueba')
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(container.querySelectorAll('.student-row .student-name')).toHaveLength(1)
    expect(screen.getByText('Alumno 16 Apellido 16 Prueba')).toBeInTheDocument()
  })
})
