import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AsistenciaPage from './AsistenciaPage'
import type { Student } from './AlumnosPage'

// Fixture de 16 alumnos para revisar el orden y la paginación de las listas.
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

// La asignatura vincula a los alumnos del fixture para habilitar el registro de asistencia.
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
  afterEach(cleanup) // Mantiene independientes los casos de lista y formulario.

  // La consulta de asistencia ordena presentes y pagina resultados después de 15.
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

  it('guarda una fecha bisiesta y convierte horas límite al formato de 24 horas', async () => {
    const user = userEvent.setup() // Simula los campos de fecha, hora y asistencia.
    const onRecordSave = vi.fn().mockResolvedValue(undefined)
    render(
      <MemoryRouter initialEntries={['/menu/asistencia']}>
        <AsistenciaPage
          students={students}
          assignments={[assignment]}
          records={[]}
          canEdit
          onRecordSave={onRecordSave}
          onRecordDelete={vi.fn().mockResolvedValue(undefined)}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    ) // Abre la página con permiso de registrar clases.

    await user.click(screen.getByRole('button', { name: /Registrar asistencia/ }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Asignatura' }), assignment.id)
    await user.clear(screen.getByRole('textbox', { name: 'Fecha (DD/MM/AAAA)' }))
    await user.type(screen.getByRole('textbox', { name: 'Fecha (DD/MM/AAAA)' }), '29/02/2024')
    await user.type(screen.getByRole('textbox', { name: 'Hora de inicio: hora' }), '12')
    await user.type(screen.getByRole('textbox', { name: 'Hora de inicio: minutos' }), '00')
    await user.type(screen.getByRole('textbox', { name: 'Hora de fin: hora' }), '12')
    await user.type(screen.getByRole('textbox', { name: 'Hora de fin: minutos' }), '00')
    await user.click(screen.getAllByRole('radio', { name: 'PM' })[1]) // Cambia únicamente la hora de término a PM.
    await user.click(screen.getByRole('button', { name: 'Registrar asistencia' }))

    expect(onRecordSave).toHaveBeenCalledOnce() // Una fecha válida y un intervalo válido se persisten.
    expect(onRecordSave).toHaveBeenCalledWith(
      expect.objectContaining({
        assignmentId: assignment.id,
        assignmentName: 'Matemáticas',
        date: '29/02/2024',
        startTime: '00:00',
        endTime: '12:00',
        students: expect.arrayContaining([
          expect.objectContaining({ studentId: 1, present: true }),
        ]),
      }),
    ) // El 12 AM equivale a medianoche y el 12 PM al mediodía.
  })

  // Ejercita dos fechas y horas concretas para documentar los límites temporales aceptados.
  it.each([
    ['fecha de calendario inexistente', '31/02/2026', '09', '00', '10', '00'],
    ['hora de término anterior al inicio', '01/12/2026', '10', '00', '10', '00'],
  ])('rechaza %s y no guarda el registro', async (_scenario, date, startHour, startMinute, endHour, endMinute) => {
    const user = userEvent.setup() // Prepara un envío con valores que no forman un intervalo válido.
    const onRecordSave = vi.fn().mockResolvedValue(undefined)
    render(
      <MemoryRouter initialEntries={['/menu/asistencia']}>
        <AsistenciaPage
          students={students}
          assignments={[assignment]}
          records={[]}
          canEdit
          onRecordSave={onRecordSave}
          onRecordDelete={vi.fn().mockResolvedValue(undefined)}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    ) // Todos los casos comparten los mismos datos iniciales.

    await user.click(screen.getByRole('button', { name: /Registrar asistencia/ }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Asignatura' }), assignment.id)
    const dateInput = screen.getByRole('textbox', { name: 'Fecha (DD/MM/AAAA)' })
    await user.clear(dateInput)
    await user.type(dateInput, date)
    await user.type(screen.getByRole('textbox', { name: 'Hora de inicio: hora' }), startHour)
    await user.type(screen.getByRole('textbox', { name: 'Hora de inicio: minutos' }), startMinute)
    await user.type(screen.getByRole('textbox', { name: 'Hora de fin: hora' }), endHour)
    await user.type(screen.getByRole('textbox', { name: 'Hora de fin: minutos' }), endMinute)
    await user.click(screen.getByRole('button', { name: 'Registrar asistencia' }))

    expect(screen.getByRole('alert')).toBeInTheDocument() // El mensaje describe la fecha u horario inválido.
    expect(onRecordSave).not.toHaveBeenCalled() // El registro inválido no llega al backend.
  })

  it('impide guardar un formulario parcialmente completado', async () => {
    const user = userEvent.setup() // Crea un registro sin completar sus horas.
    const onRecordSave = vi.fn().mockResolvedValue(undefined)
    render(
      <MemoryRouter>
        <AsistenciaPage
          students={students}
          assignments={[assignment]}
          records={[]}
          canEdit
          onRecordSave={onRecordSave}
          onRecordDelete={vi.fn().mockResolvedValue(undefined)}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    ) // El formulario conserva los campos horarios vacíos hasta que el usuario los complete.

    await user.click(screen.getByRole('button', { name: /Registrar asistencia/ }))
    await user.selectOptions(screen.getByRole('combobox', { name: 'Asignatura' }), assignment.id)
    expect(screen.getByRole('textbox', { name: 'Hora de inicio: hora' })).toBeInvalid() // La hora es obligatoria.
    await user.click(screen.getByRole('button', { name: 'Registrar asistencia' }))

    expect(onRecordSave).not.toHaveBeenCalled() // Los campos requeridos vacíos bloquean el guardado.
  })
})
