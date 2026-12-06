import { useEffect, useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { deleteAssignmentResource, loadAssignmentResources, saveAssignmentResource } from '../api-store'
import type { AssignmentResource } from '../api-store'
import type { AppUser } from '../api'
import DashboardSidebar, { DashboardPageTitle } from '../components/DashboardSidebar'
import type { Student } from './AlumnosPage'
import type { Assignment } from './AsignaturasPage'

const allowedExtensions = [
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'ppt',
  'pptx',
  'odt',
  'ods',
  'odp',
  'rtf',
  'txt',
  'csv',
]
const acceptedFileTypes = allowedExtensions.map((extension) => `.${extension}`).join(',')

type PortalAsignaturaPageProps = {
  assignments: Assignment[]
  students: Student[]
  currentUser: AppUser | null
  onLogout: () => void
}

const fullName = (student: Student) =>
  `${student.nombres} ${student.primerApellido} ${student.segundoApellido}`.trim()

const getFileExtension = (file: File) =>
  file.name.split('.').pop()?.toLocaleLowerCase() ?? ''

const formatUploadDate = (date: string) => {
  const parsedDate = new Date(date)
  return Number.isNaN(parsedDate.getTime())
    ? date
    : parsedDate.toLocaleDateString('es-CL')
}

const PortalAsignaturaPage = ({
  assignments,
  students,
  currentUser,
  onLogout,
}: PortalAsignaturaPageProps) => {
  const { assignmentId, resourceId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const assignment = assignments.find((item) => item.id === assignmentId)
  const isCreateRoute = location.pathname.endsWith('/recursos/nuevo')
  const isEditRoute = resourceId !== undefined
  const isResourceForm = isCreateRoute || isEditRoute
  const canManageResources =
    currentUser?.role === 'profesor' &&
    assignment?.professors?.some((professor) => professor.id === currentUser.id) === true
  const assignedStudents =
    assignment === undefined
      ? []
      : students.filter((student) => assignment.studentIds.includes(student.id))

  const [loadedResources, setLoadedResources] = useState<{
    assignmentId: string
    resources: AssignmentResource[]
  } | null>(null)
  const [loadedAssignmentId, setLoadedAssignmentId] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const [formValues, setFormValues] = useState<{
    locationKey: string
    name: string
    selectedFile: File | null
  }>({ locationKey: '', name: '', selectedFile: null })
  const [errorMessage, setErrorMessage] = useState('')
  const [confirmingDeleteId, setConfirmingDeleteId] = useState<string | null>(null)

  const resources =
    loadedResources !== null && loadedResources.assignmentId === assignment?.id
      ? loadedResources.resources
      : []
  const assignmentIdToLoad = assignment?.id
  useEffect(() => {
    if (assignmentIdToLoad === undefined) return

    let active = true
    void loadAssignmentResources(assignmentIdToLoad)
      .then((loadedResources) => {
        if (!active) return
        setLoadedResources({
          assignmentId: assignmentIdToLoad,
          resources: loadedResources,
        })
        setLoadedAssignmentId(assignmentIdToLoad)
      })
      .catch((error: unknown) => {
        if (!active) return
        console.error('No se pudieron cargar los recursos de la asignatura.', error)
        setLoadedAssignmentId(assignmentIdToLoad)
        setErrorMessage(
          error instanceof Error ? error.message : 'No se pudieron cargar los recursos.',
        )
      })

    return () => {
      active = false
    }
  }, [assignmentIdToLoad])

  const editingResource = resources.find((resource) => resource.id === resourceId)
  const isLoading =
    assignment !== undefined && loadedAssignmentId !== assignment.id
  const currentFormValues =
    formValues.locationKey === location.key
      ? formValues
      : {
          locationKey: location.key,
          name: isEditRoute ? editingResource?.name ?? '' : '',
          selectedFile: null,
        }

  const portalPath = `/menu/asignaturas/${assignmentId}`

  const saveResource = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!canManageResources || assignment === undefined || isSaving) return

    const trimmedName = currentFormValues.name.trim()
    if (!trimmedName) {
      setErrorMessage('Ingresa un nombre para el recurso.')
      return
    }
    if (isCreateRoute && currentFormValues.selectedFile === null) {
      setErrorMessage('Selecciona un archivo para subir.')
      return
    }
    if (
      currentFormValues.selectedFile !== null &&
      !allowedExtensions.includes(getFileExtension(currentFormValues.selectedFile))
    ) {
      setErrorMessage(
        `La extensión del archivo no está permitida. Usa un documento compatible (${allowedExtensions.join(', ')}).`,
      )
      return
    }
    if (isEditRoute && editingResource === undefined) {
      setErrorMessage('No se encontró el recurso que intentas editar.')
      return
    }

    setIsSaving(true)
    setErrorMessage('')
    try {
      const savedResource = await saveAssignmentResource(
        assignment.id,
        isEditRoute ? resourceId ?? null : null,
        trimmedName,
        currentFormValues.selectedFile ?? undefined,
      )
      setLoadedResources((current) => {
        const currentResources =
          current?.assignmentId === assignment.id ? current.resources : []
        return {
          assignmentId: assignment.id,
          resources: isEditRoute
            ? currentResources.map((resource) =>
                resource.id === savedResource.id ? savedResource : resource,
              )
            : [savedResource, ...currentResources],
        }
      })
      navigate(portalPath)
    } catch (error: unknown) {
      console.error('No se pudo guardar el recurso de la asignatura.', error)
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo guardar el recurso.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const removeResource = async (resource: AssignmentResource) => {
    if (!canManageResources) return
    try {
      await deleteAssignmentResource(resource.id)
      setLoadedResources((current) => ({
        assignmentId: assignment?.id ?? '',
        resources:
          current?.assignmentId === assignment?.id
            ? current.resources.filter((item) => item.id !== resource.id)
            : [],
      }))
      setConfirmingDeleteId(null)
      setErrorMessage('')
    } catch (error: unknown) {
      console.error('No se pudo eliminar el recurso de la asignatura.', error)
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo eliminar el recurso.',
      )
    }
  }

  const discardChanges = () => {
    setErrorMessage('')
    navigate(portalPath)
  }

  return (
    <div className="dashboard-shell">
      <DashboardSidebar onLogout={onLogout} />
      <main className="dashboard-content">
        <header className="dashboard-header students-header">
          <DashboardPageTitle>
            <h1>
              {isResourceForm
                ? isEditRoute
                  ? 'Editar recurso'
                  : 'Agregar recurso'
                : assignment?.nombre ?? 'Portal de asignatura'}
            </h1>
          </DashboardPageTitle>
        </header>

        {assignment === undefined ? (
          <section className="students-panel" role="alert">
            <p>No se encontró la asignatura solicitada.</p>
            <Link to="/menu/asignaturas">Volver a asignaturas</Link>
          </section>
        ) : isResourceForm ? (
          <section className="students-panel portal-resource-form-panel">
            <Link className="portal-back-link" to={portalPath}>
              Volver al portal de {assignment.nombre}
            </Link>
            {!canManageResources ? (
              <p role="alert">Solo el profesor vinculado puede gestionar recursos.</p>
            ) : isEditRoute && isLoading ? (
              <p role="status">Cargando recurso…</p>
            ) : isEditRoute && editingResource === undefined ? (
              <p role="alert">
                {errorMessage || 'No se encontró el recurso que intentas editar.'}
              </p>
            ) : (
              <form className="portal-resource-form" onSubmit={saveResource} noValidate>
                <h2>{isEditRoute ? 'Actualiza los datos del recurso' : 'Datos del recurso'}</h2>
                <label className="portal-resource-field">
                  Nombre del recurso
                  <input
                    autoComplete="off"
                    name="nombre"
                    required
                    value={currentFormValues.name}
                    onChange={(event) => {
                      setFormValues({
                        ...currentFormValues,
                        name: event.target.value,
                      })
                      setErrorMessage('')
                    }}
                  />
                </label>
                <label className="portal-resource-field">
                  Archivo
                  <input
                    accept={acceptedFileTypes}
                    name="archivo"
                    required={!isEditRoute}
                    type="file"
                    onChange={(event) => {
                      setFormValues({
                        ...currentFormValues,
                        selectedFile: event.target.files?.[0] ?? null,
                      })
                      setErrorMessage('')
                    }}
                  />
                  {isEditRoute && (
                    <span className="portal-resource-help">
                      Archivo actual: {editingResource?.fileName}. Selecciona otro solo si
                      quieres reemplazarlo.
                    </span>
                  )}
                  {!isEditRoute && (
                    <span className="portal-resource-help">
                      Formatos permitidos: {allowedExtensions.join(', ')}.
                    </span>
                  )}
                </label>
                {errorMessage && (
                  <p className="portal-resource-error" role="alert">
                    {errorMessage}
                  </p>
                )}
                <div className="student-form-actions">
                  <button className="primary-button" disabled={isSaving} type="submit">
                    {isSaving
                      ? 'Guardando…'
                      : isEditRoute
                        ? 'Guardar cambios'
                        : 'Subir recurso'}
                  </button>
                  <button
                    className="secondary-button"
                    disabled={isSaving}
                    onClick={discardChanges}
                    type="button"
                  >
                    Descartar cambios
                  </button>
                </div>
              </form>
            )}
          </section>
        ) : (
          <section className="students-panel portal-assignment-panel">
            <Link className="portal-back-link" to="/menu/asignaturas">
              Volver a asignaturas
            </Link>
            <section className="portal-assignment-summary" aria-labelledby="portal-summary-title">
              <div>
                <p className="portal-section-eyebrow">Asignatura</p>
                <h2 id="portal-summary-title">{assignment.nombre}</h2>
              </div>
              <p>
                <strong>Profesor{assignment.professors?.length === 1 ? '' : 'es'}:</strong>{' '}
                {assignment.professors?.map((professor) => professor.name).join(', ') ||
                  'Sin profesor vinculado'}
              </p>
            </section>

            <section className="portal-roster" aria-labelledby="portal-roster-title">
              <div className="portal-section-heading">
                <div>
                  <h2 id="portal-roster-title">Alumnos matriculados</h2>
                  <p>{assignedStudents.length} alumnos en esta asignatura</p>
                </div>
              </div>
              {assignedStudents.length === 0 ? (
                <p className="portal-empty-state">No hay alumnos matriculados.</p>
              ) : (
                <ul className="portal-student-list">
                  {assignedStudents.map((student) => (
                    <li key={student.id}>{fullName(student)}</li>
                  ))}
                </ul>
              )}
            </section>

            <section className="portal-resources" aria-labelledby="portal-resources-title">
              <div className="portal-section-heading">
                <div>
                  <h2 id="portal-resources-title">Recursos de la asignatura</h2>
                  <p>Material disponible para descargar</p>
                </div>
                {canManageResources && (
                  <Link className="primary-button portal-add-resource" to={`${portalPath}/recursos/nuevo`}>
                    <span aria-hidden="true">+</span> Agregar recurso
                  </Link>
                )}
              </div>
              {errorMessage && (
                <p className="portal-resource-error" role="alert">
                  {errorMessage}
                </p>
              )}
              {isLoading ? (
                <p role="status">Cargando recursos…</p>
              ) : resources.length === 0 ? (
                <p className="portal-empty-state">Aún no hay recursos disponibles.</p>
              ) : (
                <ul className="portal-resource-list">
                  {resources.map((resource) => (
                    <li className="portal-resource-row" key={resource.id}>
                      <div className="portal-resource-details">
                        <strong>{resource.name}</strong>
                        <span>{resource.fileName}</span>
                        <small>Subido el {formatUploadDate(resource.uploadedAt)}</small>
                      </div>
                      <div className="portal-resource-actions">
                        <a
                          className="student-action-button"
                          href={resource.downloadUrl}
                        >
                          Descargar
                        </a>
                        {canManageResources &&
                          (confirmingDeleteId === resource.id ? (
                            <div
                              className="student-delete-confirmation"
                              role="group"
                              aria-label={`Confirmar eliminación de ${resource.name}`}
                            >
                              <span>¿Eliminar este recurso?</span>
                              <button
                                className="student-action-button student-delete-button"
                                onClick={() => void removeResource(resource)}
                                type="button"
                              >
                                Sí, eliminar
                              </button>
                              <button
                                className="student-action-button"
                                onClick={() => setConfirmingDeleteId(null)}
                                type="button"
                              >
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <>
                              <Link
                                className="student-action-button"
                                to={`${portalPath}/recursos/${resource.id}/editar`}
                              >
                                Editar
                              </Link>
                              <button
                                className="student-action-button student-delete-button"
                                onClick={() => setConfirmingDeleteId(resource.id)}
                                type="button"
                              >
                                Eliminar
                              </button>
                            </>
                          ))}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </section>
        )}
      </main>
    </div>
  )
}

export default PortalAsignaturaPage
