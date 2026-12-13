import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Accessible reusable modal: Esc / backdrop closes, focus moves in, stays inside (Tab trap) and is restored. */
export default function Modal({ open, title, onClose, children, footer }) {
  const dialogRef = useRef(null)
  // Latest onClose in a ref, so an inline `onClose={() => ...}` does not re-run the effect
  // on every parent render (that used to steal focus from inputs inside the modal).
  const onCloseRef = useRef(onClose)
  useEffect(() => { onCloseRef.current = onClose })

  useEffect(() => {
    if (!open) return undefined
    const previous = document.activeElement
    dialogRef.current?.focus()
    const onKey = (e) => {
      if (e.key === 'Escape') { onCloseRef.current?.(); return }
      if (e.key !== 'Tab' || !dialogRef.current) return
      const items = dialogRef.current.querySelectorAll(FOCUSABLE)
      if (items.length === 0) { e.preventDefault(); return }
      const first = items[0]
      const last = items[items.length - 1]
      const inside = dialogRef.current.contains(document.activeElement)
      if (e.shiftKey && (document.activeElement === first || !inside || document.activeElement === dialogRef.current)) {
        e.preventDefault(); last.focus()
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault(); first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      previous?.focus?.()
    }
  }, [open])

  if (!open) return null
  return createPortal(
    <div className="ev-modal-backdrop" role="presentation" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className="ev-modal" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={dialogRef}>
        <div className="ev-modal-head">
          <h3>{title}</h3>
          <button type="button" className="ev-modal-x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <div className="ev-modal-body">{children}</div>
        {footer && <div className="ev-modal-foot">{footer}</div>}
      </div>
    </div>,
    document.body,
  )
}
