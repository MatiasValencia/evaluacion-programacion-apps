import { useEffect, useState, type FormEvent } from 'react'
import {
  createManagedUser,
  deleteManagedUser,
  getManagedUsers,
  updateManagedUser,
  type AppUser,
  type ManagedUser,
  type UserAccountChanges,
  type UserRole,
} from '../api'
import type { Assignment } from './AsignaturasPage'
import DashboardSidebar, { DashboardPageTitle } from '../components/DashboardSidebar'
import Pagination from '../components/Pagination'
import { sortAssignmentsByName } from '../utils/list-order'
import { usePagination } from '../utils/pagination'

type UsersPageProps = {
  user: AppUser
  assignments: Assignment[]
  onLogout: () => void
}

const roleOptions: { value: UserRole; label: string }[] = [
  { value: 'administrador', label: 'Administrador' },
  { value: 'profesor', label: 'Profesor' },
  { value: 'psicologo', label: 'Psicólogo' },
  { value: 'consulta', label: 'Consulta' },
]

const emptyForm = {
  email: '',
  firstName: '',
  lastName: '',
  role: 'consulta' as UserRole,
  asignaturas: [] as number[],
  password: '',
}

const UsersPage = ({ user, assignments, onLogout }: UsersPageProps) => {
  const [users, setUsers] = useState<ManagedUser[]>([])
  const [form, setForm] = useState(emptyForm)
  const [editingUserId, setEditingUserId] = useState<number | null>(null)
  const [errorMessage, setErrorMessage] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const usersPagination = usePagination(users)

  const refreshUsers = async () => {
    setUsers(await getManagedUsers())
  }

  useEffect(() => {
    let active = true
    void getManagedUsers()
      .then((loadedUsers) => {
        if (active) setUsers(loadedUsers)
      })
      .catch((error: unknown) => {
        if (active) {
          setErrorMessage(
            error instanceof Error ? error.message : 'No se pudieron cargar las cuentas.',
          )
        }
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [])

  const resetForm = () => {
    setForm(emptyForm)
    setEditingUserId(null)
    setErrorMessage('')
  }

  const handleEdit = (managedUser: ManagedUser) => {
    if (managedUser.id === user.id) return
    setForm({
      email: managedUser.email,
      firstName: managedUser.firstName,
      lastName: managedUser.lastName,
      role: managedUser.role,
      asignaturas: managedUser.asignaturas,
      password: '',
    })
    setEditingUserId(managedUser.id)
    setErrorMessage('')
  }

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setErrorMessage('')
    setIsSaving(true)

    const changes: UserAccountChanges = {
      email: form.email.trim(),
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      role: form.role,
      asignaturas: form.role === 'profesor' ? form.asignaturas : [],
      ...(form.password ? { password: form.password } : {}),
    }

    try {
      if (editingUserId === null) {
        if (!form.password) {
          setErrorMessage('La contraseña es obligatoria para crear una cuenta.')
          return
        }
        await createManagedUser({ ...changes, password: form.password })
      } else {
        await updateManagedUser(editingUserId, changes)
      }
      await refreshUsers()
      resetForm()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo guardar la cuenta.',
      )
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (managedUser: ManagedUser) => {
    if (
      managedUser.id === user.id ||
      managedUser.isSuperuser ||
      !window.confirm(`¿Eliminar la cuenta de ${managedUser.email}?`)
    ) {
      return
    }

    setErrorMessage('')
    try {
      await deleteManagedUser(managedUser.id)
      await refreshUsers()
      if (editingUserId === managedUser.id) resetForm()
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : 'No se pudo eliminar la cuenta.',
      )
    }
  }

  return (
    <div className="dashboard-shell">
      <DashboardSidebar onLogout={onLogout} />
      <main className="dashboard-content">
        <header className="dashboard-header students-header">
          <DashboardPageTitle>
            <h1>Usuarios</h1>
          </DashboardPageTitle>
        </header>

        <section className="user-settings-panel users-management-panel">
          <h2>{editingUserId === null ? 'Crear cuenta' : 'Editar cuenta'}</h2>
          <p>Las cuentas se guardan en Django y usan los mismos permisos en ambas interfaces.</p>

          <form className="login-form user-settings-form" onSubmit={handleSave}>
            {errorMessage && (
              <p className="login-message login-error" role="alert">
                {errorMessage}
              </p>
            )}

            <label>
              Correo electrónico
              <input
                type="email"
                autoComplete="email"
                required
                value={form.email}
                onChange={(event) => setForm({ ...form, email: event.target.value })}
                disabled={isSaving}
              />
            </label>

            <label>
              Nombre
              <input
                type="text"
                autoComplete="given-name"
                maxLength={150}
                required
                value={form.firstName}
                onChange={(event) => setForm({ ...form, firstName: event.target.value })}
                disabled={isSaving}
              />
            </label>

            <label>
              Apellido
              <input
                type="text"
                autoComplete="family-name"
                maxLength={150}
                required
                value={form.lastName}
                onChange={(event) => setForm({ ...form, lastName: event.target.value })}
                disabled={isSaving}
              />
            </label>

            <label>
              Rol
              <select
                value={form.role}
                onChange={(event) => {
                  const role = roleOptions.find(
                    (option) => option.value === event.target.value,
                  )?.value
                  if (role) setForm({ ...form, role, asignaturas: [] })
                }}
                disabled={isSaving}
              >
                {roleOptions.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            {form.role === 'profesor' && (
              <label>
                Asignaturas asignadas
                <select
                  multiple
                  value={form.asignaturas.map(String)}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      asignaturas: Array.from(
                        event.currentTarget.selectedOptions,
                        (option) => Number(option.value),
                      ),
                    })
                  }
                  disabled={isSaving}
                  required
                >
                  {sortAssignmentsByName(assignments).map((assignment) => (
                    <option key={assignment.id} value={assignment.id}>
                      {assignment.nombre}
                    </option>
                  ))}
                </select>
              </label>
            )}

            <label>
              {editingUserId === null ? 'Contraseña' : 'Nueva contraseña (opcional)'}
              <input
                type="password"
                autoComplete="new-password"
                minLength={8}
                required={editingUserId === null}
                value={form.password}
                onChange={(event) => setForm({ ...form, password: event.target.value })}
                disabled={isSaving}
              />
            </label>

            <div className="login-form-actions">
              <button type="submit" disabled={isSaving}>
                {isSaving ? 'Guardando…' : editingUserId === null ? 'Crear cuenta' : 'Guardar cambios'}
              </button>
              {editingUserId !== null && (
                <button
                  type="button"
                  className="secondary-button"
                  disabled={isSaving}
                  onClick={resetForm}
                >
                  Cancelar edición
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="users-list-panel" aria-labelledby="users-list-title">
          <h2 id="users-list-title">Cuentas registradas</h2>
          {isLoading ? (
            <p role="status">Cargando usuarios…</p>
          ) : users.length === 0 ? (
            <p className="dashboard-empty-state">No hay cuentas registradas.</p>
          ) : (
            <div className="users-table-scroll">
              <table className="users-table">
                <thead>
                  <tr>
                    <th scope="col">Nombre</th>
                    <th scope="col">Correo</th>
                    <th scope="col">Rol</th>
                    <th scope="col">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {usersPagination.pageItems.map((managedUser) => {
                    const roleLabel =
                      roleOptions.find(({ value }) => value === managedUser.role)?.label ??
                      managedUser.role
                    const fullName = [managedUser.firstName, managedUser.lastName]
                      .filter(Boolean)
                      .join(' ')

                    return (
                      <tr key={managedUser.id}>
                        <td>{fullName || 'Sin nombre'}</td>
                        <td>{managedUser.email}</td>
                        <td>
                          {roleLabel}
                          {managedUser.isSuperuser && ' · Superusuario'}
                        </td>
                        <td className="users-table-actions">
                          <button
                            type="button"
                            className="secondary-button"
                            disabled={managedUser.id === user.id || managedUser.isSuperuser}
                            onClick={() => handleEdit(managedUser)}
                            title={
                              managedUser.id === user.id
                                ? 'Usa Configurar usuario para editar tu cuenta'
                                : managedUser.isSuperuser
                                  ? 'El superusuario se administra desde Django Administration'
                                : undefined
                            }
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="users-delete-button"
                            disabled={managedUser.id === user.id || managedUser.isSuperuser}
                            onClick={() => void handleDelete(managedUser)}
                            title={
                              managedUser.isSuperuser
                                ? 'El superusuario se administra desde Django Administration'
                                : undefined
                            }
                          >
                            Eliminar
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
          {!isLoading && (
            <Pagination
              itemCount={users.length}
              page={usersPagination.page}
              pageCount={usersPagination.pageCount}
              onPageChange={usersPagination.setPage}
            />
          )}
        </section>
      </main>
    </div>
  )
}

export default UsersPage
