type StudentName = {
  nombres: string
  primerApellido: string
  segundoApellido: string
}

const spanishCollator = new Intl.Collator('es-CL', { sensitivity: 'base' })

export const compareStudentSurnames = (left: StudentName, right: StudentName) =>
  spanishCollator.compare(left.primerApellido, right.primerApellido) ||
  spanishCollator.compare(left.segundoApellido, right.segundoApellido) ||
  spanishCollator.compare(left.nombres, right.nombres)

export const sortStudentsBySurname = <T extends StudentName>(students: readonly T[]) =>
  [...students].sort(compareStudentSurnames)

export const sortAssignmentsByName = <T extends { nombre: string }>(
  assignments: readonly T[],
) => [...assignments].sort((left, right) => spanishCollator.compare(left.nombre, right.nombre))
