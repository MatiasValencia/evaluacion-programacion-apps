import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import HabilidadesPedagogicasPage, {
  type PedagogicalSkill,
} from './HabilidadesPedagogicasPage'
import type { Student } from './AlumnosPage'

// Alumno base para las rutas de creación y edición de competencias.
const student: Student = {
  id: 7,
  nombres: 'Ana',
  primerApellido: 'Pérez',
  segundoApellido: 'López',
  rut: '12345678-K',
  apoderado: 'María Pérez',
  telefono: '912345678',
}

// Renderiza la página bajo la ruta usada por la aplicación y expone el destino tras guardar.
const renderPage = (
  onSkillSave: (skill: PedagogicalSkill) => Promise<void>,
  canEdit = true,
) => {
  const user = userEvent.setup() // Usa interacciones accesibles y asíncronas.
  render(
    <MemoryRouter initialEntries={['/menu/alumnos/7/habilidades/nueva']}>
      <Routes>
        <Route
          path="/menu/alumnos/:studentId/habilidades/nueva"
          element={
            <HabilidadesPedagogicasPage
              students={[student]}
              skills={[]}
              canEdit={canEdit}
              onSkillSave={onSkillSave}
              onLogout={vi.fn()}
            />
          }
        />
        <Route path="/menu/alumnos/:studentId" element={<p>Ficha del alumno</p>} />
        <Route path="/menu/alumnos" element={<p>Lista de alumnos</p>} />
      </Routes>
    </MemoryRouter>,
  )

  return user
}

describe('HabilidadesPedagogicasPage', () => {
  afterEach(cleanup) // Aísla el DOM entre pruebas.

  it('guarda una competencia válida y navega a la ficha del alumno', async () => {
    const saveSkill = vi.fn<(skill: PedagogicalSkill) => Promise<void>>().mockResolvedValue(undefined)
    const user = renderPage(saveSkill) // Simula un guardado exitoso y mantiene verificable el callback.

    await user.type(screen.getByRole('textbox', { name: 'Título' }), ' Trabajo en equipo ')
    await user.selectOptions(
      screen.getByRole('combobox', { name: 'Tipo de competencia' }),
      'especifica',
    )
    await user.type(
      screen.getByRole('textbox', { name: 'Descripción' }),
      ' Colabora con sus compañeros. ',
    )
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(saveSkill).toHaveBeenCalledOnce()) // El callback espera la validación y el guardado asíncrono.
    expect(saveSkill.mock.calls[0][0]).toMatchObject({
      studentId: student.id,
      title: 'Trabajo en equipo',
      description: 'Colabora con sus compañeros.',
      competencyType: 'especifica',
    }) // El contenido se recorta y se asocia al alumno y tipo seleccionados.
    expect(await screen.findByText('Ficha del alumno')).toBeInTheDocument() // El éxito regresa al perfil del alumno.
  })

  it('rechaza título o descripción compuestos solo por espacios', async () => {
    const saveSkill = vi.fn<(skill: PedagogicalSkill) => Promise<void>>().mockResolvedValue(undefined)
    const user = renderPage(saveSkill) // Abre el formulario de una competencia nueva.

    await user.type(screen.getByRole('textbox', { name: 'Título' }), '   ')
    await user.type(screen.getByRole('textbox', { name: 'Descripción' }), '   ')
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Ingresa un título y una descripción para la competencia.',
    ) // El formulario muestra su validación propia y no persiste valores vacíos.
    expect(saveSkill).not.toHaveBeenCalled()
  })

  it('no permite enviar el formulario vacío por sus campos obligatorios', async () => {
    const saveSkill = vi.fn<(skill: PedagogicalSkill) => Promise<void>>().mockResolvedValue(undefined)
    const user = renderPage(saveSkill) // Los controles empiezan vacíos salvo el tipo predeterminado.

    expect(screen.getByRole('textbox', { name: 'Título' })).toBeInvalid() // El título es requerido en el navegador.
    expect(screen.getByRole('textbox', { name: 'Descripción' })).toBeInvalid() // La descripción también es requerida.
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    expect(saveSkill).not.toHaveBeenCalled() // El navegador evita el envío con campos obligatorios vacíos.
  })

  it('acepta los límites de longitud definidos para título y descripción', async () => {
    const saveSkill = vi.fn<(skill: PedagogicalSkill) => Promise<void>>().mockResolvedValue(undefined)
    const user = renderPage(saveSkill) // Comprueba los máximos declarados por los campos del formulario.
    const title = screen.getByRole('textbox', { name: 'Título' })
    const description = screen.getByRole('textbox', { name: 'Descripción' })
    const titleAtLimit = 'T'.repeat(120)
    const descriptionAtLimit = 'D'.repeat(2000)

    expect(title).toHaveAttribute('maxlength', '120') // El título acepta hasta 120 caracteres.
    expect(description).toHaveAttribute('maxlength', '2000') // La descripción acepta hasta 2000 caracteres.
    fireEvent.change(title, { target: { value: titleAtLimit } }) // Inserta exactamente el límite superior del título.
    fireEvent.change(description, { target: { value: descriptionAtLimit } }) // Inserta exactamente el límite superior de la descripción.
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' }))

    await waitFor(() => expect(saveSkill).toHaveBeenCalledOnce()) // Ambos límites son válidos y permiten guardar.
    expect(saveSkill.mock.calls[0][0].title).toHaveLength(120)
    expect(saveSkill.mock.calls[0][0].description).toHaveLength(2000)
  })

  it('redirige al perfil del alumno cuando el usuario no puede editar competencias', () => {
    renderPage(vi.fn().mockResolvedValue(undefined), false) // Simula un usuario de solo consulta.

    expect(screen.getByText('Ficha del alumno')).toBeInTheDocument() // La ruta protegida vuelve al perfil asociado.
  })
})
