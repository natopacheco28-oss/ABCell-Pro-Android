import type { ReactNode } from 'react'

interface FieldProps {
  id: string
  label: string
  children: ReactNode
  hint?: string | undefined
  error?: string | undefined
  required?: boolean | undefined
  className?: string | undefined
}

export function Field({ id, label, children, hint, error, required = false, className = '' }: FieldProps) {
  return (
    <div className={`field ${className}`}>
      <label htmlFor={id}>{label}{required ? <span className="required" aria-hidden="true"> *</span> : null}</label>
      {children}
      {error ? <p id={`${id}-error`} className="field-error" role="alert">{error}</p> : hint ? <p id={`${id}-hint`} className="field-hint">{hint}</p> : null}
    </div>
  )
}

export const inputClass = 'form-input'
export const textareaClass = 'form-input form-textarea'
export const selectClass = 'form-input form-select'
