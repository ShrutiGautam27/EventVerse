import { useCallback, useMemo, useState } from 'react'

/**
 * Client-side pagination. Goes back to page 1 whenever `items` changes (new search/filter/sort),
 * so pass a memoized list (useMemo), otherwise every render counts as a new list.
 */
export default function usePagination(items, pageSize = 6) {
  // The chosen page remembers which list it was chosen for; a new list means page 1.
  const [state, setState] = useState({ page: 1, items, pageSize })
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const sameList = state.items === items && state.pageSize === pageSize
  const page = sameList ? Math.min(state.page, totalPages) : 1

  const setPage = useCallback(
    (p) => setState({ page: Math.min(Math.max(1, p), totalPages), items, pageSize }),
    [totalPages, items, pageSize],
  )
  const pageItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize],
  )
  return { page, totalPages, pageItems, setPage }
}
