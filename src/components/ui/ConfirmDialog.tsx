import { AlertTriangle } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { Button } from './Button'
import { Field, inputClass } from './Field'
import { InlineError } from './Feedback'
import { Modal } from './Modal'

interface Props {
  open: boolean
  title: string
  description: string
  confirmLabel?: string
  danger?: boolean
  requireCode?: boolean
  confirmationText?: string
  loading?: boolean
  error?: string
  onClose: () => void
  onConfirm: (code: string) => void
  children?: ReactNode
}

export function ConfirmDialog({ open, title, description, confirmLabel = 'Confirmar', danger = false, requireCode = false, confirmationText = '', loading = false, error = '', onClose, onConfirm, children }: Props) {
  const [code, setCode] = useState('')
  const [confirmation, setConfirmation] = useState('')
  useEffect(() => { if (open) { setCode(''); setConfirmation('') } }, [open])
  const blocked = (requireCode && !code.trim()) || (confirmationText !== '' && confirmation !== confirmationText)
  return (
    <Modal
      open={open} title={title} description={description} onClose={onClose} closeDisabled={loading} size="small"
      footer={<>
        <Button onClick={onClose} disabled={loading}>Cancelar</Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={() => onConfirm(code)} disabled={blocked} loading={loading}>{confirmLabel}</Button>
      </>}
    >
      <div className={danger ? 'confirm-warning danger' : 'confirm-warning'}>
        <AlertTriangle size={20} aria-hidden="true" />
        <p>Revisa la operación antes de continuar. Esta acción puede modificar información de forma permanente.</p>
      </div>
      {children}
      {confirmationText ? (
        <Field id="confirm-phrase" label={`Escribe «${confirmationText}» para confirmar`} required>
          <input id="confirm-phrase" className={inputClass} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} autoComplete="off" />
        </Field>
      ) : null}
      {requireCode ? (
        <Field id="confirm-master-code" label="Clave maestra" required>
          <input id="confirm-master-code" type="password" inputMode="numeric" className={inputClass} value={code} onChange={(e) => setCode(e.target.value)} autoComplete="current-password" placeholder="Clave maestra" />
        </Field>
      ) : null}
      <InlineError message={error} />
    </Modal>
  )
}
