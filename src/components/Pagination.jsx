import { memo } from 'react'

function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null
  return (
    <nav className="ev-pagination" aria-label="Pagination">
      <button type="button" onClick={() => onChange(page - 1)} disabled={page === 1}>Prev</button>
      {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
        <button key={p} type="button" className={p === page ? 'active' : ''}
          aria-current={p === page ? 'page' : undefined} onClick={() => onChange(p)}>{p}</button>
      ))}
      <button type="button" onClick={() => onChange(page + 1)} disabled={page === totalPages}>Next</button>
    </nav>
  )
}
export default memo(Pagination)
