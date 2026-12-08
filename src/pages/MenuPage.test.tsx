import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MenuPage from './MenuPage'
import type { Student } from './AlumnosPage'
import type { Assignment } from './AsignaturasPage'
import type { AttendanceRecord } from './AsistenciaPage'
import type { EvaluationGrade } from './EvaluacionesPage'

// Datos mínimos compartidos por los resúmenes de asistencia y evaluación.
const students: Student[] = [
  {
    id: 1,
    nombres: 'Ana',
    primerApellido: 'Pérez',
    segundoApellido: 'López',
    rut: '12345678-K',
    apoderado: 'Apoderado',
    telefono: '912345678',
  },
]
const assignments: Assignment[] = [
  { id: 'math', nombre: 'Matemáticas', studentIds: [1], gradeCount: 1, gradeWeights: [100] },
]

// Monta el dashboard con los datos configurados por cada escenario.
const renderPage = (
  attendanceRecords: AttendanceRecord[] = [],
  evaluationGrades: EvaluationGrade[] = [],
  dashboardAssignments = assignments,
  isLoading = false,
) => {
  render(
    <MemoryRouter initialEntries={['/menu']}>
      <MenuPage
        students={students}
        assignments={dashboardAssignments}
        attendanceRecords={attendanceRecords}
        evaluationGrades={evaluationGrades}
        isLoading={isLoading}
        onLogout={vi.fn()}
      />
    </MemoryRouter>,
  )
}

describe('MenuPage', () => {
  afterEach(cleanup) // Evita que el contenido de un dashboard afecte otro escenario.

  it('muestra conteos y mensajes vacíos cuando no existen registros', () => {
    renderPage([], [], []) // Usa listas vacías para comprobar el estado inicial.

    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument() // Identifica la página principal.
    expect(screen.getByText('Asignaturas totales').nextElementSibling).toHaveTextContent('0') // El conteo corresponde a la lista recibida.
    expect(screen.getByText('Alumnos totales').nextElementSibling).toHaveTextContent('1') // El conteo de alumnos refleja los datos compartidos.
    expect(screen.getByText('Aún no hay registros de asistencia.')).toBeInTheDocument() // El estado vacío de asistencia es explícito.
    expect(screen.getAllByText('Aún no hay notas registradas.')).toHaveLength(2) // Ambos rankings indican que no hay notas.
  })

  it('muestra un estado de carga en cada widget mientras se solicitan los datos', () => {
    renderPage([], [], [], true)

    expect(screen.getAllByText('Cargando...')).toHaveLength(7)
    expect(screen.queryByText('Aún no hay registros de asistencia.')).not.toBeInTheDocument()
    expect(screen.queryByText('Aún no hay notas registradas.')).not.toBeInTheDocument()
    expect(screen.queryByText('Aún no hay asignaturas registradas.')).not.toBeInTheDocument()
  })

  it('resume asistencia, porcentajes y mejores y peores notas', () => {
    const attendanceRecords: AttendanceRecord[] = [
      {
        id: 'attendance-1',
        assignmentId: 'math',
        assignmentName: 'Matemáticas',
        date: '01/12/2026',
        startTime: '08:00',
        endTime: '09:00',
        students: [
          { studentId: 1, studentName: 'Ana Pérez López', present: true },
          { studentId: 2, studentName: 'Luis Soto Díaz', present: false },
        ],
      },
    ] // Una persona presente y una ausente representan porcentajes iguales.
    const evaluationGrades: EvaluationGrade[] = [
      { id: 'grade-low', assignmentId: 'math', studentId: 1, value: 3.9, gradeNumber: 1 },
      { id: 'grade-high', assignmentId: 'math', studentId: 1, value: 6.8, gradeNumber: 1 },
      { id: 'grade-mid', assignmentId: 'math', studentId: 1, value: 5.2, gradeNumber: 1 },
      { id: 'grade-extra', assignmentId: 'math', studentId: 1, value: 4.5, gradeNumber: 1 },
    ] // Los cuatro valores verifican orden descendente y ascendente con límites de tres.
    renderPage(attendanceRecords, evaluationGrades) // Entrega los registros para construir el resumen.

    expect(screen.getByText('01/12/2026 · 08:00–09:00')).toBeInTheDocument() // La asistencia reciente incluye fecha y horario.
    expect(screen.getByText('1 presentes')).toBeInTheDocument() // La tarjeta cuenta a quienes asistieron.
    expect(screen.getByText('1 ausentes')).toBeInTheDocument() // La tarjeta cuenta a quienes faltaron.
    expect(screen.getByRole('img', {
      name: 'Matemáticas: 50,0% presentes, 50,0% ausentes',
    })).toBeInTheDocument() // El gráfico de asistencia expresa porcentajes correctamente.

    const bestGrades = screen.getByRole('heading', { name: 'Tres mejores notas' }).parentElement
    const lowestGrades = screen.getByRole('heading', { name: 'Tres peores notas' }).parentElement
    expect(within(bestGrades as HTMLElement).getAllByRole('listitem')).toHaveLength(3) // El ranking alto muestra solo tres notas.
    expect(within(bestGrades as HTMLElement).getAllByRole('listitem')[0]).toHaveTextContent('6,8') // La mejor nota aparece primero.
    expect(within(lowestGrades as HTMLElement).getAllByRole('listitem')).toHaveLength(3) // El ranking bajo también se limita a tres.
    expect(within(lowestGrades as HTMLElement).getAllByRole('listitem')[0]).toHaveTextContent('3,9') // La nota más baja aparece primero en ese ranking.
  })

  it('presenta enlaces hacia las páginas de asistencia y evaluaciones', () => {
    renderPage() // Monta el dashboard sin datos adicionales.

    expect(screen.getByRole('link', { name: 'Ver asistencia' })).toHaveAttribute('href', '/menu/asistencia') // El acceso rápido conserva la ruta de asistencia.
    expect(screen.getByRole('link', { name: 'Ver evaluaciones' })).toHaveAttribute('href', '/menu/evaluaciones') // El acceso rápido conserva la ruta de evaluaciones.
  })
})
