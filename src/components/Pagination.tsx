import { PAGE_SIZE } from '../utils/pagination'

type PaginationProps = {
  itemCount: number
  page: number
  pageCount: number
  onPageChange: (page: number) => void
}

const Pagination = ({ itemCount, page, pageCount, onPageChange }: PaginationProps) => {
  if (itemCount <= PAGE_SIZE) return null

  return (
    <nav className="pagination-controls" aria-label="Paginación">
      <button
        className="secondary-button"
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={page === 1}
      >
        Anterior
      </button>
      <span aria-live="polite">
        Página {page} de {pageCount}
      </span>
      <button
        className="secondary-button"
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={page === pageCount}
      >
        Siguiente
      </button>
    </nav>
  )
}

export default Pagination
