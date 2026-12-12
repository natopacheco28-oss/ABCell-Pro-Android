import { CalendarDays, Edit3, FileText, History, MapPin, MessageCircle, Plus, Printer, Save, Trash2, User, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { errorMessage, type Orden, type OrderStatus } from '../../shared/api'
import { useWorkspace } from '../../context/WorkspaceContext'
import { folio, formatDate, money, numericValue } from '../../lib/format'
import { ESTATUS_ORDEN, METODOS_PAGO } from '../../lib/constants'
import { useRemote } from '../../hooks/useRemote'
import { mobileApi } from '../../mobile/storage'
import { OrderForm } from '../orders/OrderForm'
import { Button, IconButton } from '../ui/Button'
import { ConfirmDialog } from '../ui/ConfirmDialog'
import { EmptyState, ErrorState, InlineError, LoadingState } from '../ui/Feedback'
import { Field, inputClass, selectClass } from '../ui/Field'
import { StatusBadge } from '../ui/StatusBadge'
import { PrintOrderMenu } from '../print/PrintMenu'
import { buildTicket } from '../../mobile/printHelpers'
import { pushBackHandler } from '../../mobile/backStack'
import type { ConfiguracionTaller } from '../../shared/api'

export function OrderInspector({ onClose }: { onClose: () => void }) {
  const { selectedFolio, selectOrder, refreshVersion, refreshAll, notify } = useWorkspace()
  const remote = useRemote(
    () => selectedFolio === null
      ? Promise.resolve({ order: null as Orden | null, payments: [] as Awaited<ReturnType<typeof mobileApi.listPayments>>, locations: [] as Awaited<ReturnType<typeof mobileApi.listLocations>> })
      : Promise.all([
          mobileApi.getOrder(selectedFolio),
          mobileApi.listPayments(selectedFolio),
          mobileApi.listLocations(true),
        ]).then(([order, payments, locations]) => ({ order, payments, locations })),
    [selectedFolio, refreshVersion],
  )
  const [status, setStatus] = useState<OrderStatus>('Recibido')
  const [location, setLocation] = useState('Sin asignar')
  const [settle, setSettle] = useState(true)
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState('Efectivo')
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(false)
  const [ticketOpen, setTicketOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const [printOpen, setPrintOpen] = useState(false)
  const [printCfg, setPrintCfg] = useState<ConfiguracionTaller | null>(null)
  const order = remote.data?.order ?? null

  useEffect(() => {
    let alive = true
    mobileApi.getConfig().then((c) => { if (alive) setPrintCfg(c) }).catch(() => undefined)
    return () => { alive = false }
  }, [selectedFolio])

  // Botón atrás del teléfono: cierra la edición o el detalle de la orden.
  useEffect(() => {
    if (selectedFolio === null) return
    return pushBackHandler(() => {
      if (editing) { setEditing(false); return true }
      onClose()
      return true
    })
  }, [selectedFolio, editing, onClose])

  useEffect(() => {
    if (!order) return
    setStatus(order.estatus)
    setLocation(order.ubicacion || 'Sin asignar')
    setAmount(order.saldo > 0 ? String(order.saldo) : '')
    setMethod(order.metodo_pago || 'Efectivo')
  }, [order])

  const run = async (key: string, op: () => Promise<void>) => {
    setBusy(key); setError('')
    try { await op() } catch (reason) { setError(errorMessage(reason)) } finally { setBusy('') }
  }

  if (selectedFolio === null) return null
  if (editing && order) {
    return (
      <div className="inspector-overlay" role="dialog" aria-modal="true" aria-label="Editar orden">
        <div className="inspector-sheet">
          <div className="inspector-heading">
            <div><span className="eyebrow">Editar</span><h2>{folio(order.folio)}</h2></div>
            <IconButton icon={X} label="Cerrar edición" onClick={() => setEditing(false)} />
          </div>
          <OrderForm order={order} onCancel={() => setEditing(false)} onSaved={() => { setEditing(false); void remote.reload() }} />
        </div>
      </div>
    )
  }

  return (
    <div className="inspector-overlay" role="dialog" aria-modal="true" aria-label="Detalle de orden">
      <div className="inspector-sheet">
        <div className="inspector-heading">
          <div><span className="eyebrow">Detalle</span><h2>{order ? folio(order.folio) : 'Orden seleccionada'}</h2></div>
          <IconButton icon={X} label="Cerrar detalle" onClick={onClose} />
        </div>
        {remote.loading && !remote.data ? <LoadingState label="Cargando orden…" /> : null}
        {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
        {remote.data && !order ? <EmptyState title="Orden no disponible" description="La orden pudo haberse eliminado." action={<Button onClick={() => selectOrder(null)}>Limpiar selección</Button>} /> : null}
        {order ? (
          <div className="inspector-content">
            <div className="inspector-order-title">
              <div><StatusBadge status={order.estatus} /><h3>{order.marca} {order.modelo}</h3><p><User size={14} aria-hidden="true" />{order.cliente_nombre} · {order.cliente_tel}</p></div>
              <IconButton icon={Edit3} label="Editar todos los datos" onClick={() => setEditing(true)} />
            </div>
            <div className="inspector-amounts">
              <div><span>Total</span><strong>{money(order.costo_total)}</strong></div>
              <div><span>Pagado</span><strong>{money(order.anticipo)}</strong></div>
              <div><span>Saldo</span><strong>{money(order.saldo)}</strong></div>
            </div>
            <dl className="detail-list">
              <div><dt>Falla</dt><dd>{order.falla}</dd></div>
              <div><dt><MapPin size={13} /> Ubicación</dt><dd>{order.ubicacion}</dd></div>
              <div><dt><CalendarDays size={13} /> Ingreso</dt><dd>{formatDate(order.fecha_ingreso, true)}</dd></div>
              <div><dt>Categoría / color</dt><dd>{order.categoria} · {order.color || 'Sin color indicado'}</dd></div>
              {order.imei ? <div><dt>IMEI / Serie</dt><dd>{order.imei}</dd></div> : null}
              {order.estado_fisico ? <div><dt>Estado físico</dt><dd>{order.estado_fisico}</dd></div> : null}
              {order.pin_pass || (order.patron && order.patron !== 'Sin patrón') ? (
                <div><dt>Acceso</dt><dd>{order.pin_pass ? `PIN: ${order.pin_pass}` : ''}{order.pin_pass && order.patron !== 'Sin patrón' ? ' · ' : ''}{order.patron !== 'Sin patrón' ? `Patrón: ${order.patron}` : ''}</dd></div>
              ) : null}
              {order.notas_internas ? <div><dt>Notas internas</dt><dd>{order.notas_internas}</dd></div> : null}
            </dl>

            <section className="inspector-section">
              <h3>Estado y ubicación</h3>
              <div className="form-grid">
                <Field id="inspector-status" label="Estado"><select id="inspector-status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value as OrderStatus)}>{ESTATUS_ORDEN.map((i) => <option key={i}>{i}</option>)}</select></Field>
                <Field id="inspector-location" label="Ubicación">
                  <select id="inspector-location" className={selectClass} value={location} onChange={(e) => setLocation(e.target.value)}>
                    <option>Sin asignar</option>
                    {(remote.data?.locations ?? []).map((i) => <option key={i.id}>{i.nombre}</option>)}
                    {location !== 'Sin asignar' && !(remote.data?.locations ?? []).some((i) => i.nombre === location) ? <option>{location}</option> : null}
                  </select>
                </Field>
                <label className="checkbox-field"><input type="checkbox" checked={settle} onChange={(e) => setSettle(e.target.checked)} /><span>Liquidar saldo al entregar</span></label>
                <Field id="inspector-method" label="Método de pago"><select id="inspector-method" className={selectClass} value={method} onChange={(e) => setMethod(e.target.value)}>{METODOS_PAGO.map((m) => <option key={m}>{m}</option>)}</select></Field>
              </div>
              <Button variant="primary" icon={Save} loading={busy === 'status'} onClick={() => void run('status', async () => {
                const updated = await mobileApi.updateStatus({ folio: order.folio, estatus: status, ubicacion: location, liquidar_al_entregar: settle, metodo_pago_entrega: method })
                if (!updated) throw new Error('La orden ya no existe.')
                notify(`Orden ${folio(order.folio)} actualizada.`)
                await remote.reload(); refreshAll()
              })}>Guardar estado</Button>
            </section>

            <section className="inspector-section">
              <h3><History size={16} aria-hidden="true" /> Pagos y abonos</h3>
              {(remote.data?.payments ?? []).length ? (
                <div className="payment-list">
                  {(remote.data?.payments ?? []).map((p) => (
                    <div key={p.id} className="payment-row"><span>{formatDate(p.fecha, true)} · {p.metodo_pago}</span><strong>{money(p.monto)}</strong></div>
                  ))}
                </div>
              ) : <p className="muted-text">Sin pagos registrados.</p>}
              <div className="form-grid">
                <Field id="inspector-amount" label="Nuevo abono"><input id="inspector-amount" type="number" min="0" step="0.01" className={inputClass} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
                <Field id="inspector-pay-method" label="Método"><select id="inspector-pay-method" className={selectClass} value={method} onChange={(e) => setMethod(e.target.value)}>{METODOS_PAGO.map((m) => <option key={m}>{m}</option>)}</select></Field>
              </div>
              <Button icon={Plus} loading={busy === 'pay'} disabled={numericValue(amount) <= 0} onClick={() => void run('pay', async () => {
                const updated = await mobileApi.addPayment({ folio: order.folio, monto: numericValue(amount), metodo_pago: method })
                if (!updated) throw new Error('La orden ya no existe.')
                notify('Abono registrado.')
                setAmount(''); await remote.reload(); refreshAll()
              })}>Registrar abono</Button>
            </section>

            <section className="inspector-section">
              <h3>Ticket y aviso</h3>
              <div className="button-row">
                <Button icon={FileText} onClick={() => setTicketOpen(true)}>Ver ticket</Button>
                <Button variant="primary" icon={Printer} onClick={() => setPrintOpen(true)}>Imprimir ticket</Button>
                <Button icon={MessageCircle} loading={busy === 'wa'} onClick={() => void run('wa', async () => {
                  const cfg = await mobileApi.getConfig()
                  const wa = mobileApi.whatsappUrl(order, cfg, order.estatus === 'Listo para entregar' ? 'listo' : 'recibido')
                  if (!order.cliente_tel.trim()) throw new Error('La orden no tiene teléfono.')
                  window.open(wa.url, '_blank', 'noopener')
                  try { await navigator.clipboard.writeText(wa.message) } catch { /* noop */ }
                  notify('WhatsApp abierto. Mensaje copiado.')
                })}>WhatsApp</Button>
                <Button variant="danger" icon={Trash2} onClick={() => { setDeleting(true); setDeleteError('') }}>Borrar orden</Button>
              </div>
            </section>
            <InlineError message={error} />
          </div>
        ) : null}

        {order && ticketOpen ? (
          <div className="ticket-box" role="document">
            <h3>Ticket {folio(order.folio)}</h3>
            <pre>{ticketTextFor(order, printCfg)}</pre>
            <div className="button-row">
              <Button icon={FileText} onClick={() => void navigator.clipboard.writeText(ticketTextFor(order, printCfg)).then(() => notify('Ticket copiado.'))}>Copiar ticket</Button>
              <Button variant="primary" icon={Printer} onClick={() => setPrintOpen(true)}>Imprimir ticket</Button>
              <Button onClick={() => setTicketOpen(false)}>Cerrar</Button>
            </div>
          </div>
        ) : null}

        {order && printOpen && printCfg ? (
          <PrintOrderMenu order={order} cfg={printCfg} open={printOpen} onClose={() => setPrintOpen(false)} onDone={(msg) => { notify(msg); setPrintOpen(false) }} />
        ) : null}

        <ConfirmDialog
          open={deleting} title="Borrar orden" description={order ? `Se borrará la orden ${folio(order.folio)} y sus pagos. Esta acción no se puede deshacer.` : ''}
          confirmLabel="Borrar orden" danger requireCode loading={busy === 'delete'} error={deleteError}
          onClose={() => { setDeleting(false); setDeleteError('') }}
          onConfirm={(code) => void run('delete', async () => {
            if (!order) return
            const result = await mobileApi.removeOrder(order.folio, code)
            if (!result.ok) throw new Error(result.message)
            notify(result.message); setDeleting(false); selectOrder(null); refreshAll()
          })}
        />
      </div>
    </div>
  )
}

function ticketTextFor(order: Orden, cfg: ConfiguracionTaller | null): string {
  if (cfg) return buildTicket(order, cfg).ticketText
  return mobileApi.ticketText(order, {
    nombre_establecimiento: 'ABCell Pro', telefono: '', direccion: '', logo_path: '', logo_data_url: '',
    politicas_garantia: '', texto_agradecimiento: 'Gracias por su confianza.', simbolo_moneda: '$', codigo_pais: '52',
    plantilla_recibido: '', plantilla_listo: '', plantilla_recordatorio: '', plantilla_custom: '', theme: 'dark',
  })
}
