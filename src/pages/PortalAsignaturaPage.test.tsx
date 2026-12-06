import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  deleteAssignmentResource,
  loadAssignmentResources,
  saveAssignmentResource,
} from '../api-store'
import PortalAsignaturaPage from './PortalAsignaturaPage'

vi.mock('../api-store', () => ({
  deleteAssignmentResource: vi.fn(),
  loadAssignmentResources: vi.fn(),
  saveAssignmentResource: vi.fn(),
}))

const assignment = {
  id: '12',
  nombre: 'Matemáticas',
  studentIds: [3],
  professors: [{ id: 8, name: 'Laura Pérez' }],
}
const resource = {
  id: '25',
  assignmentId: '12',
  name: 'Guía de estudio',
  downloadUrl: '/api/documentos-asignatura/25/descargar/',
  fileName: 'guia.pdf',
  uploadedAt: '2026-12-01T10:00:00Z',
}
const students = [
  {
    id: 3,
    nombres: 'Ana',
    primerApellido: 'Pérez',
    segundoApellido: 'López',
    rut: '12345678-K',
    apoderado: 'Apoderado',
    telefono: '912345678',
  },
]
const professor = {
  id: 8,
  email: 'laura@example.test',
  firstName: 'Laura',
  lastName: 'Pérez',
  role: 'profesor' as const,
}

const renderPortal = (
  path: string,
  role: 'profesor' | 'consulta' = 'profesor',
  subject = assignment,
  userId = 8,
) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route
          path="/menu/asignaturas/:assignmentId"
          element={
            <PortalAsignaturaPage
              assignments={[subject]}
              students={students}
              currentUser={{ ...professor, id: userId, role }}
              onLogout={vi.fn()}
            />
          }
        />
        <Route
          path="/menu/asignaturas/:assignmentId/recursos/nuevo"
          element={
            <PortalAsignaturaPage
              assignments={[subject]}
              students={students}
              currentUser={{ ...professor, id: userId, role }}
              onLogout={vi.fn()}
            />
          }
        />
        <Route
          path="/menu/asignaturas/:assignmentId/recursos/:resourceId/editar"
          element={
            <PortalAsignaturaPage
              assignments={[subject]}
              students={students}
              currentUser={{ ...professor, id: userId, role }}
              onLogout={vi.fn()}
            />
          }
        />
      </Routes>
    </MemoryRouter>,
  )

describe('PortalAsignaturaPage', () => {
  beforeEach(() => {
    vi.mocked(loadAssignmentResources).mockResolvedValue([])
    vi.mocked(saveAssignmentResource).mockResolvedValue(resource)
    vi.mocked(deleteAssignmentResource).mockResolvedValue(undefined)
  })

  afterEach(() => {
    cleanup()
    vi.clearAllMocks()
  })

  it('muestra la asignatura, su profesor, alumnos y recursos descargables', async () => {
    vi.mocked(loadAssignmentResources).mockResolvedValue([resource])
    renderPortal('/menu/asignaturas/12', 'consulta')

    expect(await screen.findByRole('heading', { name: 'Matemáticas', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Laura Pérez')).toBeInTheDocument()
    expect(screen.getByText('Ana Pérez López')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Descargar' })).toHaveAttribute(
      'href',
      resource.downloadUrl,
    )
    expect(screen.queryByRole('link', { name: /Agregar recurso/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()
  })

  it('solo ofrece controles de gestión al profesor vinculado a la asignatura', async () => {
    vi.mocked(loadAssignmentResources).mockResolvedValue([resource])
    const anotherProfessorAssignment = {
      ...assignment,
      professors: [{ id: 20, name: 'Otro profesor' }],
    }
    renderPortal('/menu/asignaturas/12', 'profesor', anotherProfessorAssignment)

    await screen.findByRole('heading', { name: 'Recursos de la asignatura' })
    expect(screen.queryByRole('link', { name: /Agregar recurso/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Descargar' })).toBeInTheDocument()
  })

  it('rechaza extensiones de archivo no permitidas', async () => {
    const user = userEvent.setup({ applyAccept: false })
    renderPortal('/menu/asignaturas/12/recursos/nuevo')
    await screen.findByRole('heading', { name: 'Agregar recurso' })

    await user.type(screen.getByRole('textbox', { name: 'Nombre del recurso' }), 'Programa')
    await user.upload(
      screen.getByLabelText(/Archivo/),
      new File(['contenido'], 'programa.exe', { type: 'application/octet-stream' }),
    )
    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))

    expect(screen.getByRole('alert')).toHaveTextContent('La extensión del archivo no está permitida')
    expect(saveAssignmentResource).not.toHaveBeenCalled()
  })

  it('requiere nombre y archivo antes de subir un recurso', async () => {
    const user = userEvent.setup()
    renderPortal('/menu/asignaturas/12/recursos/nuevo')
    await screen.findByRole('heading', { name: 'Agregar recurso' })

    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Ingresa un nombre para el recurso.')

    await user.type(screen.getByRole('textbox', { name: 'Nombre del recurso' }), 'Apuntes')
    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Selecciona un archivo para subir.')
    expect(saveAssignmentResource).not.toHaveBeenCalled()
  })

  it('rechaza un archivo si falta el nombre del recurso', async () => {
    const user = userEvent.setup()
    renderPortal('/menu/asignaturas/12/recursos/nuevo')
    await screen.findByRole('heading', { name: 'Agregar recurso' })

    await user.upload(
      screen.getByLabelText(/Archivo/),
      new File(['contenido'], 'guia.pdf', { type: 'application/pdf' }),
    )
    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Ingresa un nombre para el recurso.')
    expect(saveAssignmentResource).not.toHaveBeenCalled()
  })

  it('sube un recurso válido y vuelve al portal con el recurso disponible', async () => {
    const user = userEvent.setup()
    renderPortal('/menu/asignaturas/12/recursos/nuevo')
    await screen.findByRole('heading', { name: 'Agregar recurso' })

    await user.type(screen.getByRole('textbox', { name: 'Nombre del recurso' }), 'Guía de estudio')
    await user.upload(
      screen.getByLabelText(/Archivo/),
      new File(['contenido'], 'guia.pdf', { type: 'application/pdf' }),
    )
    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))

    await waitFor(() => {
      expect(saveAssignmentResource).toHaveBeenCalledWith(
        '12',
        null,
        'Guía de estudio',
        expect.objectContaining({ name: 'guia.pdf' }),
      )
    })
    expect(await screen.findByRole('heading', { name: 'Recursos de la asignatura' })).toBeInTheDocument()
    expect(screen.getByText('Guía de estudio')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Descargar' })).toHaveAttribute(
      'href',
      resource.downloadUrl,
    )
  })

  it('descarta cambios pendientes y regresa al portal sin guardar', async () => {
    const user = userEvent.setup()
    renderPortal('/menu/asignaturas/12/recursos/nuevo')
    await screen.findByRole('heading', { name: 'Agregar recurso' })
    await user.type(screen.getByRole('textbox', { name: 'Nombre del recurso' }), 'No guardar')
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }))

    expect(await screen.findByRole('heading', { name: 'Recursos de la asignatura' })).toBeInTheDocument()
    expect(screen.queryByText('No guardar')).not.toBeInTheDocument()
    expect(saveAssignmentResource).not.toHaveBeenCalled()
  })

  it('permite editar el nombre sin reemplazar el archivo existente', async () => {
    vi.mocked(loadAssignmentResources).mockResolvedValue([resource])
    vi.mocked(saveAssignmentResource).mockResolvedValue({
      ...resource,
      name: 'Guía actualizada',
    })
    const user = userEvent.setup()
    renderPortal('/menu/asignaturas/12/recursos/25/editar')

    const nameField = await screen.findByRole('textbox', { name: 'Nombre del recurso' })
    await waitFor(() => expect(nameField).toHaveValue('Guía de estudio'))
    await user.clear(nameField)
    await user.type(nameField, 'Guía actualizada')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => {
      expect(saveAssignmentResource).toHaveBeenCalledWith(
        '12',
        '25',
        'Guía actualizada',
        undefined,
      )
    })
    expect(await screen.findByText('Guía actualizada')).toBeInTheDocument()
  })

  it('elimina un recurso después de confirmar la acción', async () => {
    vi.mocked(loadAssignmentResources).mockResolvedValue([resource])
    const user = userEvent.setup()
    renderPortal('/menu/asignaturas/12')

    await screen.findByRole('link', { name: 'Editar' })
    await user.click(screen.getByRole('button', { name: 'Eliminar' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    await waitFor(() => {
      expect(deleteAssignmentResource).toHaveBeenCalledWith(resource.id)
    })
    expect(screen.queryByText('Guía de estudio')).not.toBeInTheDocument()
  })
})
