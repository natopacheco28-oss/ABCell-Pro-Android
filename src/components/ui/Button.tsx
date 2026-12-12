import { LoaderCircle, type LucideIcon } from 'lucide-react'
import type { ButtonHTMLAttributes, ReactNode } from 'react'

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'warning'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant
  icon?: LucideIcon
  loading?: boolean
  children?: ReactNode
}

export function Button({ variant = 'secondary', icon: Icon, loading = false, children, className = '', disabled, type = 'button', ...props }: ButtonProps) {
  return (
    <button type={type} className={`button button-${variant} ${className}`} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <LoaderCircle size={17} className="spin" aria-hidden="true" /> : Icon ? <Icon size={17} aria-hidden="true" /> : null}
      {children ? <span>{children}</span> : null}
    </button>
  )
}

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: LucideIcon
  label: string
  variant?: Variant
  loading?: boolean
}

export function IconButton({ icon: Icon, label, variant = 'ghost', loading = false, className = '', disabled, ...props }: IconButtonProps) {
  return (
    <button type="button" className={`icon-button button-${variant} ${className}`} aria-label={label} title={label} disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <LoaderCircle size={18} className="spin" aria-hidden="true" /> : <Icon size={18} aria-hidden="true" />}
    </button>
  )
}
