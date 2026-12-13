import { forwardRef, memo, useId } from 'react'

/** Reusable labelled input with error text. Pass `as="select"` or `as="textarea"` if needed. */
const FormField = forwardRef(function FormField(
  { label, error, hint, as: Tag = 'input', className = '', children, id: idProp, ...rest }, ref,
) {
  const autoId = useId()
  const id = idProp ?? autoId
  const describedBy = error ? `${id}-err` : hint ? `${id}-hint` : undefined
  return (
    <div className={`ev-field ${error ? 'has-error' : ''} ${className}`}>
      {label && <label htmlFor={id}>{label}</label>}
      <Tag id={id} ref={ref} aria-invalid={!!error} aria-describedby={describedBy} {...rest}>{children}</Tag>
      {hint && !error && <small id={`${id}-hint`}>{hint}</small>}
      {error && <small id={`${id}-err`} role="alert" className="ev-error">{error}</small>}
    </div>
  )
})

export default memo(FormField)
