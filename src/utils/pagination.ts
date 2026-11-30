import { useState } from 'react'

export const PAGE_SIZE = 15

export const usePagination = <T,>(items: readonly T[], pageSize = PAGE_SIZE) => {
  const [pageState, setPageState] = useState({ page: 1, itemCount: items.length })
  const pageCount = Math.max(1, Math.ceil(items.length / pageSize))
  const page =
    pageState.itemCount === items.length
      ? Math.min(pageState.page, pageCount)
      : 1
  const setPage = (nextPage: number) =>
    setPageState({
      page: Math.max(1, Math.min(nextPage, pageCount)),
      itemCount: items.length,
    })

  return {
    page,
    pageCount,
    pageItems: items.slice((page - 1) * pageSize, page * pageSize),
    setPage,
  }
}
