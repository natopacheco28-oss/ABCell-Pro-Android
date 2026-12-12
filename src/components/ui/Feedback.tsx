import { AlertCircle, CheckCircle2, Inbox, LoaderCircle, RefreshCw, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { useWorkspace } from '../../context/WorkspaceContext'
import { Button, IconButton } from './Button'

export function LoadingState({ label = 'Cargando información…' }: { label?: string }) {
  return <div className="state-panel" role="status"><LoaderCircle className="spin" size={24} aria-hidden="true" /><span>{label}</span></div>
}
export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="state-panel state-error" role="alert">
      <AlertCircle size={24} aria-hidden="true" />
      <div><strong>No se pudo completar la consulta</strong><p>{message}</p></div>
      {onRetry ? <Button icon={RefreshCw} onClick={onRetry}>Reintentar</Button> : null}
    </div>
  )
}
export function EmptyState({ title, description, action, icon }: { title: string; description?: string; action?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="state-panel state-empty">
            {icon ?? <Inbox size={28} aria-hidden="true" />}<strong>{title}</strong>{description ? <p>{description}</p> : null}{action}
    </div>
  )
}
export function InlineError({ message }: { message?: string }) {
  return message ? <div className="inline-error" role="alert"><AlertCircle size={17} aria-hidden="true" /><span>{message}</span></div> : null
}
export function SnackbarRegion() {
  const { toasts, dismissToast } = useWorkspace()
  return (
    <div className="snackbar-region" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div key={toast.id} className={`snackbar snackbar-${toast.tone}`} role={toast.tone === 'error' ? 'alert' : 'status'}>
          {toast.tone === 'success' ? <CheckCircle2 size={19} aria-hidden="true" /> : <AlertCircle size={19} aria-hidden="true" />}
          <span>{toast.message}</span>
          <IconButton icon={X} label="Cerrar notificación" onClick={() => dismissToast(toast.id)} />
        </div>
      ))}
    </div>
  )
}
