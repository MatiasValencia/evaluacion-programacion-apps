import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  deleteStudentDocument,
  loadStudentDocuments,
  saveStudentDocument,
  type StudentDocument,
} from '../api-store'
import AlumnosPage, { type Student } from './AlumnosPage'

vi.mock('../api-store', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../api-store')>()
  return {
    ...actual,
    deleteStudentDocument: vi.fn(),
    loadStudentDocuments: vi.fn().mockResolvedValue([]),
    saveStudentDocument: vi.fn(),
    deleteStudentDocument: vi.fn(),
  }
})

// Fixture de alumnos usado para comprobar el orden de la lista y los límites de página.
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

const documentStudent: Student = {
  id: 23,
  nombres: 'Ana',
  primerApellido: 'Pérez',
  segundoApellido: 'González',
  rut: '1234567-K',
  apoderado: 'María Pérez',
  telefono: '912345678',
}

const savedDocument: StudentDocument = {
  id: '54',
  studentId: documentStudent.id,
  name: 'Certificado de discapacidad',
  downloadUrl: '/api/documentos-estudiante/54/descargar/',
  fileName: 'certificado.pdf',
  uploadedAt: '2026-12-01',
}

const renderStudentDocumentRoutes = (
  canManageStudentDocuments: boolean,
  initialEntry = '/menu/alumnos/23/expedientes/nuevo',
  documents: StudentDocument[] = [],
) => {
  vi.mocked(loadStudentDocuments).mockResolvedValue(documents)
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route
          path="/menu/alumnos/:studentId/*"
          element={
            <AlumnosPage
              students={[documentStudent]}
              canEdit={false}
              canEditSkills={false}
              canManageStudentDocuments={canManageStudentDocuments}
              pedagogicalSkills={[]}
              onSkillDelete={vi.fn().mockResolvedValue(undefined)}
              onStudentSave={vi.fn().mockResolvedValue(undefined)}
              onStudentDelete={vi.fn().mockResolvedValue(undefined)}
              onLogout={vi.fn()}
            />
          }
        />
      </Routes>
    </MemoryRouter>,
  )
}

describe('AlumnosPage', () => {
  afterEach(() => {
    cleanup() // Desmonta la página para aislar el siguiente escenario.
    vi.mocked(deleteStudentDocument).mockReset()
    vi.mocked(loadStudentDocuments).mockReset().mockResolvedValue([])
    vi.mocked(saveStudentDocument).mockReset()
    vi.restoreAllMocks() // Restaura alertas u otros mocks del navegador.
  })

  // La lista debe ordenar por apellido y mostrar una sola página de hasta 15 filas.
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

  it('guarda un alumno válido con los datos requeridos y los límites permitidos', async () => {
    const user = userEvent.setup() // Prepara eventos de teclado y clic.
    const onStudentSave = vi.fn<(student: Student) => Promise<void>>().mockResolvedValue(undefined)
    render(
      <MemoryRouter>
        <AlumnosPage
          students={[]}
          canEdit
          canEditSkills={false}
          pedagogicalSkills={[]}
          onSkillDelete={vi.fn().mockResolvedValue(undefined)}
          onStudentSave={onStudentSave}
          onStudentDelete={vi.fn().mockResolvedValue(undefined)}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    ) // Abre el listado vacío con permisos para crear alumnos.

    await user.click(screen.getByRole('button', { name: 'Agregar alumno' })) // Abre el formulario de alta.
    await user.type(screen.getByRole('textbox', { name: 'Nombres' }), 'Ana')
    await user.type(screen.getByRole('textbox', { name: 'Primer apellido' }), 'Pérez')
    await user.type(screen.getByRole('textbox', { name: 'Segundo apellido' }), 'López')
    await user.type(screen.getByRole('textbox', { name: 'Cédula de identidad (RUT)' }), '12345678-K')
    await user.type(screen.getByRole('textbox', { name: 'Nombre del apoderado' }), 'María Pérez')
    await user.type(screen.getByRole('textbox', { name: 'Teléfono' }), '912345678')
    await user.click(screen.getByRole('button', { name: 'Agregar alumno' })) // Envía el formulario completo.

    expect(onStudentSave).toHaveBeenCalledOnce() // Un registro válido se persiste una sola vez.
    expect(onStudentSave).toHaveBeenCalledWith({
      id: 0,
      nombres: 'Ana',
      primerApellido: 'Pérez',
      segundoApellido: 'López',
      rut: '12345678-K',
      apoderado: 'María Pérez',
      telefono: '912345678',
      foto: '',
    }) // El alta usa el ID provisional y conserva los valores del formulario.
  })

  it('no envía el formulario vacío ni un RUT o teléfono con formato inválido', async () => {
    const user = userEvent.setup() // Permite verificar el comportamiento nativo del formulario.
    const onStudentSave = vi.fn<(student: Student) => Promise<void>>().mockResolvedValue(undefined)
    render(
      <MemoryRouter>
        <AlumnosPage
          students={[]}
          canEdit
          canEditSkills={false}
          pedagogicalSkills={[]}
          onSkillDelete={vi.fn().mockResolvedValue(undefined)}
          onStudentSave={onStudentSave}
          onStudentDelete={vi.fn().mockResolvedValue(undefined)}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    ) // Monta el formulario de alta controlando el callback.

    await user.click(screen.getByRole('button', { name: 'Agregar alumno' }))
    const rut = screen.getByRole('textbox', { name: 'Cédula de identidad (RUT)' })
    const phone = screen.getByRole('textbox', { name: 'Teléfono' })
    expect(screen.getByRole('textbox', { name: 'Nombres' })).toBeInvalid() // Los campos requeridos vacíos son inválidos.
    await user.type(screen.getByRole('textbox', { name: 'Nombres' }), 'Ana')
    await user.type(screen.getByRole('textbox', { name: 'Primer apellido' }), 'Pérez')
    await user.type(screen.getByRole('textbox', { name: 'Segundo apellido' }), 'López')
    await user.type(rut, '1234AB')
    await user.type(screen.getByRole('textbox', { name: 'Nombre del apoderado' }), 'María')
    await user.type(phone, '12345')
    expect(rut).toBeInvalid() // El RUT requiere 7 u 8 dígitos, guión y dígito verificador.
    expect(phone).toBeInvalid() // El teléfono requiere exactamente 9 dígitos.
    await user.click(screen.getByRole('button', { name: 'Agregar alumno' }))

    expect(onStudentSave).not.toHaveBeenCalled() // El navegador bloquea formatos incorrectos antes del guardado.
  })

  it('rechaza un RUT duplicado antes de persistir un alumno', async () => {
    const user = userEvent.setup() // Prepara el formulario y el clic en guardar.
    const onStudentSave = vi.fn<(student: Student) => Promise<void>>().mockResolvedValue(undefined)
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => undefined) // Captura la alerta de duplicidad sin mostrarla.
    const existingStudent = { ...students[0], rut: '12345678-K' } // El fixture paginado usa valores no destinados a validación de formato.
    render(
      <MemoryRouter>
        <AlumnosPage
          students={[existingStudent]}
          canEdit
          canEditSkills={false}
          pedagogicalSkills={[]}
          onSkillDelete={vi.fn().mockResolvedValue(undefined)}
          onStudentSave={onStudentSave}
          onStudentDelete={vi.fn().mockResolvedValue(undefined)}
          onLogout={vi.fn()}
        />
      </MemoryRouter>,
    ) // Usa un alumno existente como fuente del RUT repetido.

    await user.click(screen.getByRole('button', { name: 'Agregar alumno' }))
    await user.type(screen.getByRole('textbox', { name: 'Nombres' }), 'Nuevo')
    await user.type(screen.getByRole('textbox', { name: 'Primer apellido' }), 'Alumno')
    await user.type(screen.getByRole('textbox', { name: 'Segundo apellido' }), 'Prueba')
    await user.type(screen.getByRole('textbox', { name: 'Cédula de identidad (RUT)' }), existingStudent.rut)
    await user.type(screen.getByRole('textbox', { name: 'Nombre del apoderado' }), 'Apoderado')
    await user.type(screen.getByRole('textbox', { name: 'Teléfono' }), '987654321')
    await user.click(screen.getByRole('button', { name: 'Agregar alumno' }))

    expect(alert).toHaveBeenCalledWith('RUT duplicado.') // La causa del rechazo se comunica explícitamente.
    expect(onStudentSave).not.toHaveBeenCalled() // Los datos duplicados nunca llegan al callback.
  })

  it('rechaza un expediente con una extensión no admitida', async () => {
    vi.mocked(saveStudentDocument).mockResolvedValue(savedDocument)
    const user = userEvent.setup({ applyAccept: false })
    renderStudentDocumentRoutes(true)

    await user.type(await screen.findByRole('textbox', { name: 'Nombre del recurso' }), 'Certificado')
    await user.upload(
      screen.getByLabelText(/Archivo/),
      new File(['contenido'], 'programa.exe', { type: 'application/octet-stream' }),
    )
    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('La extensión del archivo no está permitida')
    expect(saveStudentDocument).not.toHaveBeenCalled()
  })

  it('requiere nombre y archivo, también cuando solo uno está vacío', async () => {
    const user = userEvent.setup()
    renderStudentDocumentRoutes(true)

    await user.click(await screen.findByRole('button', { name: 'Subir recurso' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ingresa un nombre')

    await user.type(screen.getByRole('textbox', { name: 'Nombre del recurso' }), 'Certificado')
    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Selecciona un archivo')

    const nameInput = screen.getByRole('textbox', { name: 'Nombre del recurso' })
    await user.clear(nameInput)
    await user.upload(
      screen.getByLabelText(/Archivo/),
      new File(['contenido'], 'certificado.pdf', { type: 'application/pdf' }),
    )
    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Ingresa un nombre')
    expect(saveStudentDocument).not.toHaveBeenCalled()
  })

  it('sube un recurso válido y vuelve a la ficha del alumno', async () => {
    vi.mocked(saveStudentDocument).mockResolvedValue(savedDocument)
    const user = userEvent.setup()
    renderStudentDocumentRoutes(true)
    const file = new File(['contenido'], 'certificado.pdf', { type: 'application/pdf' })

    await user.type(await screen.findByRole('textbox', { name: 'Nombre del recurso' }), 'Certificado de discapacidad')
    await user.upload(screen.getByLabelText(/Archivo/), file)
    await user.click(screen.getByRole('button', { name: 'Subir recurso' }))

    expect(saveStudentDocument).toHaveBeenCalledWith(
      documentStudent.id,
      null,
      'Certificado de discapacidad',
      file,
    )
    expect(await screen.findByRole('heading', { name: 'Ficha del alumno' })).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'Descargar' })).toHaveAttribute(
      'href',
      savedDocument.downloadUrl,
    )
  })

  it('descarta el formulario y permite que otros roles solo descarguen', async () => {
    const user = userEvent.setup()
    renderStudentDocumentRoutes(false, `/menu/alumnos/${documentStudent.id}`, [savedDocument])

    expect(await screen.findByRole('link', { name: 'Descargar' })).toHaveAttribute(
      'href',
      savedDocument.downloadUrl,
    )
    expect(screen.queryByRole('link', { name: 'Editar' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Eliminar' })).not.toBeInTheDocument()

    cleanup()
    renderStudentDocumentRoutes(true)
    await user.type(await screen.findByRole('textbox', { name: 'Nombre del recurso' }), 'Cambio temporal')
    await user.click(screen.getByRole('button', { name: 'Descartar cambios' }))

    expect(await screen.findByRole('heading', { name: 'Ana Pérez González' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: 'Nombre del recurso' })).not.toBeInTheDocument()
    expect(saveStudentDocument).not.toHaveBeenCalled()
  })

  it('permite a un administrador o psicólogo eliminar un expediente', async () => {
    vi.mocked(deleteStudentDocument).mockResolvedValue(undefined)
    const user = userEvent.setup()
    renderStudentDocumentRoutes(
      true,
      `/menu/alumnos/${documentStudent.id}`,
      [savedDocument],
    )

    await user.click(await screen.findByRole('button', { name: 'Eliminar' }))
    await user.click(screen.getByRole('button', { name: 'Sí, eliminar' }))

    expect(deleteStudentDocument).toHaveBeenCalledWith(savedDocument.id)
    expect(await screen.findByText('Aún no hay expedientes disponibles.')).toBeInTheDocument()
  })
})
