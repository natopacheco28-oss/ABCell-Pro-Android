import { Bluetooth, Printer, Share2 } from 'lucide-react'
import { useState } from 'react'
import type { ConfiguracionTaller, Nota, Orden } from '../../shared/api'
import { Button } from '../ui/Button'
import { Field, selectClass } from '../ui/Field'
import { Modal } from '../ui/Modal'
import { printNote, shareText } from '../../mobile/printerBridge'
import { buildTicket, noteText, printNoteAction, printOrder, printOrderViaWindow, printNoteViaWindow } from '../../mobile/printHelpers'

type Width = 58 | 80

export function PrintOrderMenu({ order, cfg, open, onClose, onDone }: {
  order: Orden
  cfg: ConfiguracionTaller
  open: boolean
  onClose: () => void
  onDone: (msg: string) => void
}) {
  const [ancho, setAncho] = useState<Width>(80)
  const [busy, setBusy] = useState('')
  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key)
    try { onDone(await fn()) } catch (e) { onDone(e instanceof Error ? e.message : String(e)) } finally { setBusy('') }
  }
  return (
    <Modal open={open} title="Imprimir ticket" description="Elige el ancho de papel de tu impresora Bluetooth." onClose={onClose} size="small"
      footer={<Button onClick={onClose}>Cerrar</Button>}>
      <Field id="print-width" label="Ancho del papel">
        <select id="print-width" className={selectClass} value={ancho} onChange={(e) => setAncho(Number(e.target.value) as Width)}>
          <option value={58}>58 mm</option>
          <option value={80}>80 mm</option>
        </select>
      </Field>
      <div className="button-row">
        <Button variant="primary" icon={Bluetooth} loading={busy === 'bt'} onClick={() => void run('bt', () => printOrder(order, cfg, ancho))}>Imprimir por Bluetooth</Button>
        <Button icon={Printer} loading={busy === 'win'} onClick={() => void run('win', async () => {
          const ok = printOrderViaWindow(order, cfg)
          return ok ? 'Se abrió la vista para imprimir.' : 'No se pudo abrir la vista de impresión.'
        })}>Vista de impresión</Button>
        <Button icon={Share2} onClick={() => { shareText(buildTicket(order, cfg).ticketText); onDone('Se abrió el menú para compartir.') }}>Compartir</Button>
      </div>
    </Modal>
  )
}

export function PrintNoteMenu({ note, cfg, open, onClose, onDone }: {
  note: Nota
  cfg: ConfiguracionTaller
  open: boolean
  onClose: () => void
  onDone: (msg: string) => void
}) {
  const [ancho, setAncho] = useState<Width>(80)
  const [busy, setBusy] = useState('')
  const run = async (key: string, fn: () => Promise<string>) => {
    setBusy(key)
    try { onDone(await fn()) } catch (e) { onDone(e instanceof Error ? e.message : String(e)) } finally { setBusy('') }
  }
  return (
    <Modal open={open} title="Imprimir nota" description="Elige el ancho de papel de tu impresora Bluetooth." onClose={onClose} size="small"
      footer={<Button onClick={onClose}>Cerrar</Button>}>
      <Field id="print-note-width" label="Ancho del papel">
        <select id="print-note-width" className={selectClass} value={ancho} onChange={(e) => setAncho(Number(e.target.value) as Width)}>
          <option value={58}>58 mm</option>
          <option value={80}>80 mm</option>
        </select>
      </Field>
      <div className="button-row">
        <Button variant="primary" icon={Bluetooth} loading={busy === 'bt'} onClick={() => void run('bt', () => printNoteAction(note, cfg, ancho))}>Imprimir por Bluetooth</Button>
        <Button icon={Printer} loading={busy === 'win'} onClick={() => void run('win', async () => {
          const ok = printNoteViaWindow(note, cfg)
          return ok ? 'Se abrió la vista para imprimir.' : 'No se pudo abrir la vista de impresión.'
        })}>Vista de impresión</Button>
        <Button icon={Share2} onClick={() => { shareText(noteText(note, cfg)); onDone('Se abrió el menú para compartir.') }}>Compartir</Button>
      </div>
    </Modal>
  )
}
