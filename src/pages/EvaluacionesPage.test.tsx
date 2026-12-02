import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import EvaluacionesPage, { type EvaluationGrade } from './EvaluacionesPage'

// Alumno base inscrito en la asignatura utilizada para todos los casos de nota.
const student = {
  id: 1,
  nombres: 'Ana',
  primerApellido: 'Pérez',
  segundoApellido: 'López',
  rut: '1-9',
  apoderado: 'Apoderado',
  telefono: '123456789',
}

// Una nota pesa el 100% del promedio para aislar las reglas de validación.
const assignment = {
  id: 'assignment-1',
  nombre: 'Matemáticas',
  studentIds: [student.id],
  gradeCount: 1,
  gradeWeights: [100],
}

// Mock compartido para verificar las notas nuevas sin llamar al backend.
const onGradesSave = vi.fn<
  (previousGrades: EvaluationGrade[], nextGrades: EvaluationGrade[]) => Promise<void>
>(() => Promise.resolve())

// Monta la página editable y devuelve el usuario para interactuar con ella.
const renderPage = () => {
  const user = userEvent.setup()

  render(
    <MemoryRouter initialEntries={['/menu/evaluaciones']}>
      <EvaluacionesPage
        students={[student]}
        assignments={[assignment]}
        grades={[]}
        canEdit
        onGradesSave={onGradesSave}
        onLogout={vi.fn()}
      />
    </MemoryRouter>,
  )

  return user
}

// Abre el registro, elige la asignatura y activa la celda de la nota.
const beginGradeEntry = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(screen.getByRole('button', { name: 'Registrar notas' }))
  await user.selectOptions(screen.getByRole('combobox', { name: 'Asignatura' }), assignment.id)
  await user.click(
    screen.getByRole('button', { name: 'Agregar nota 1 a Ana Pérez López' }),
  )
  return screen.getByRole('textbox', { name: 'Nota 1 de Ana Pérez López' })
}

describe('EvaluacionesPage: registro de notas', () => {
  afterEach(cleanup) // Desmonta la página entre casos.

  beforeEach(() => {
    onGradesSave.mockClear() // Evita contar llamadas de un caso anterior.
  })

  // La coma decimal es la representación local esperada por la interfaz.
  it('CP-01: guarda y muestra una nota ingresada con coma decimal', async () => {
    const user = renderPage()
    const input = await beginGradeEntry(user)

    await user.type(input, '5,5')
    await user.keyboard('{Enter}')

    expect(screen.getByRole('button', { name: '5,5' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Guardar notas' }))

    await waitFor(() => expect(onGradesSave).toHaveBeenCalledOnce())
    expect(onGradesSave.mock.calls[0][1][0].value).toBe(5.5)
  })

  // El punto decimal también se acepta y se normaliza al mostrarlo.
  it('CP-02: convierte el punto decimal en coma al mostrar la nota', async () => {
    const user = renderPage()
    const input = await beginGradeEntry(user)

    await user.type(input, '4.8')
    await user.keyboard('{Enter}')

    expect(screen.getByRole('button', { name: '4,8' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Guardar notas' }))

    await waitFor(() => expect(onGradesSave).toHaveBeenCalledOnce())
    expect(onGradesSave.mock.calls[0][1][0].value).toBe(4.8)
  })

  // Las notas enteras válidas se muestran con una cifra decimal.
  it.each(['4', '5', '7'])('CP-03: convierte la nota entera %s en decimal', async (grade) => {
    const user = renderPage()
    const input = await beginGradeEntry(user)

    await user.type(input, grade)
    await user.keyboard('{Enter}')

    expect(screen.getByRole('button', { name: `${grade},0` })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Guardar notas' }))

    await waitFor(() => expect(onGradesSave).toHaveBeenCalledOnce())
    expect(onGradesSave.mock.calls[0][1][0].value).toBe(Number(grade))
  })

  // Los extremos 1,0 y 7,0 forman el rango inclusivo permitido.
  it.each(['1,0', '7,0'])('CP-04/05: acepta la nota válida %s', async (grade) => {
    const user = renderPage()
    const input = await beginGradeEntry(user)

    await user.type(input, grade)
    await user.keyboard('{Enter}')

    expect(screen.getByRole('button', { name: grade })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  // Valores por debajo o por encima del rango deben producir una alerta.
  it.each(['7,1', '0,9'])('CP-06: rechaza la nota fuera de rango %s', async (grade) => {
    const user = renderPage()
    const input = await beginGradeEntry(user)

    await user.type(input, grade)
    await user.keyboard('{Enter}')

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingresa una nota decimal entre 1,0 y 7,0.',
    )
    expect(onGradesSave).not.toHaveBeenCalled()
  })

  // El formulario de cambios solo permite persistir notas confirmadas con Enter.
  it('CP-07: impide guardar mientras la celda de nota sigue en edición', async () => {
    const user = renderPage()
    const input = await beginGradeEntry(user)

    await user.type(input, '5,5')
    await user.click(screen.getByRole('button', { name: 'Guardar notas' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'La celda correspondiente a la nota está sin datos.',
    )
    expect(onGradesSave).not.toHaveBeenCalled()
  })

  // Una celda vacía no representa una nota válida y no puede incorporarse al borrador.
  it('rechaza una nota vacía o con formato no numérico', async () => {
    const user = renderPage()
    const input = await beginGradeEntry(user)

    await user.keyboard('{Enter}') // Intenta confirmar una entrada vacía.
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingresa una nota decimal entre 1,0 y 7,0.',
    )
    expect(onGradesSave).not.toHaveBeenCalled()

    await user.type(input, 'abc') // Una cadena no numérica debe seguir siendo rechazada.
    await user.keyboard('{Enter}')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingresa una nota decimal entre 1,0 y 7,0.',
    )
    expect(onGradesSave).not.toHaveBeenCalled()
  })

  // Con 16 alumnos, el formulario muestra 15 filas y permite avanzar al remanente.
  it('orders students by first surname and paginates grade entry after 15 students', async () => {
    const user = userEvent.setup()
    const students = Array.from({ length: 16 }, (_, index) => {
      const number = String(16 - index).padStart(2, '0')
      return {
        ...student,
        id: Number(number),
        nombres: `Alumno ${number}`,
        primerApellido: `Apellido ${number}`,
      }
    })
    render(
      <MemoryRouter initialEntries={['/menu/evaluaciones']}>
        <EvaluacionesPage
          students={students}
          assignments={[{ ...assignment, studentIds: students.map(({ id }) => id) }]}
          grades={[]}
          canEdit
          onGradesSave={onGradesSave}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    )

    await user.click(screen.getByRole('button', { name: 'Registrar notas' }))
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Asignatura' }),
      assignment.id,
    )

    const rows = screen.getAllByRole('row')
    expect(rows).toHaveLength(16)
    expect(rows[1]).toHaveTextContent('Alumno 01 Apellido 01 López')
    expect(rows[15]).toHaveTextContent('Alumno 15 Apellido 15 López')
    expect(screen.getByText('Página 1 de 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Siguiente' }))

    expect(screen.getAllByRole('row')).toHaveLength(2)
    expect(screen.getByRole('row', { name: /Alumno 16 Apellido 16 López/ })).toBeInTheDocument()
  })
})
