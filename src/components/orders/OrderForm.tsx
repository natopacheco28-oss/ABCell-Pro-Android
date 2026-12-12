import { Save, Trash2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { errorMessage, type ActualizacionOrden, type NuevaOrden, type Orden, type OrderStatus } from '../../shared/api'
import { CATEGORIAS_EQUIPO, ESTATUS_ORDEN, METODOS_PAGO, SUBCATEGORIAS_POR_CATEGORIA } from '../../lib/constants'
import { money, numericValue } from '../../lib/format'
import { useRemote } from '../../hooks/useRemote'
import { useWorkspace } from '../../context/WorkspaceContext'
import { mobileApi } from '../../mobile/storage'
import { Button } from '../ui/Button'
import { Card } from '../ui/Page'
import { Field, inputClass, selectClass, textareaClass } from '../ui/Field'
import { ErrorState, InlineError, LoadingState } from '../ui/Feedback'
import { PatternInput } from './PatternInput'

interface FormState {
  cliente_nombre: string; cliente_tel: string; categoria: string; marca: string; modelo: string
  color: string; imei: string; pin_pass: string; patron: string; estado_fisico: string
  falla: string; servicio_nombre: string; ubicacion: string; estatus: OrderStatus
  costo_repuesto: string; costo_total: string; anticipo: string; metodo_pago: string; notas_internas: string
}

function blankForm(): FormState {
  return {
    cliente_nombre: '', cliente_tel: '', categoria: 'Celulares', marca: '', modelo: '', color: '',
    imei: '', pin_pass: '', patron: 'Sin patrón', estado_fisico: '', falla: '', servicio_nombre: '',
    ubicacion: 'Sin asignar', estatus: 'Recibido', costo_repuesto: '0', costo_total: '0',
    anticipo: '0', metodo_pago: 'Efectivo', notas_internas: '',
  }
}
function formFromOrder(o: Orden): FormState {
  return {
    cliente_nombre: o.cliente_nombre, cliente_tel: o.cliente_tel, categoria: o.categoria,
    marca: o.marca, modelo: o.modelo, color: o.color, imei: o.imei, pin_pass: o.pin_pass,
    patron: o.patron || 'Sin patrón', estado_fisico: o.estado_fisico, falla: o.falla,
    servicio_nombre: o.servicio_nombre, ubicacion: o.ubicacion || 'Sin asignar', estatus: o.estatus,
    costo_repuesto: String(o.costo_repuesto), costo_total: String(o.costo_total),
    anticipo: String(o.anticipo), metodo_pago: o.metodo_pago, notas_internas: o.notas_internas,
  }
}

interface Props { order: Orden | null; onSaved: (o: Orden) => void; onCancel: (() => void) | null }

export function OrderForm({ order, onSaved, onCancel }: Props) {
  const editing = order !== null
  const [form, setForm] = useState<FormState>(() => (order ? formFromOrder(order) : blankForm()))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [serviceId, setServiceId] = useState('')
  const { notify, refreshAll } = useWorkspace()
  const catalog = useRemote(
    () => Promise.all([mobileApi.listServices(true), mobileApi.listLocations(true)]).then(([services, locations]) => ({ services, locations })),
    [],
  )
  const brands = useMemo(() => SUBCATEGORIAS_POR_CATEGORIA[form.categoria] ?? ['Otra marca'], [form.categoria])
  const total = numericValue(form.costo_total)
  const anticipo = editing && order ? order.anticipo : numericValue(form.anticipo)
  const saldo = Math.max(0, total - anticipo)

  const set = (key: keyof FormState, value: string) => {
    setForm((c) => ({ ...c, [key]: value }))
    setErrors((c) => { const n = { ...c }; delete n[key]; return n })
  }
  const applyService = (id: string) => {
    setServiceId(id)
    const service = (catalog.data?.services ?? []).find((i) => String(i.id) === id)
    if (!service) return
    setForm((c) => ({
      ...c,
      categoria: service.categoria || c.categoria,
      marca: service.marca || c.marca,
      modelo: service.modelo && !c.modelo.trim() ? service.modelo : c.modelo,
      falla: service.nombre,
      servicio_nombre: service.nombre,
      costo_total: String(service.precio),
    }))
  }
  const validate = (): boolean => {
    const next: Record<string, string> = {}
    if (!form.cliente_nombre.trim()) next.cliente_nombre = 'Escribe el nombre del cliente.'
    if (!form.cliente_tel.trim()) next.cliente_tel = 'Escribe un teléfono de contacto.'
    if (!form.marca.trim()) next.marca = 'Indica la marca o consola.'
    if (!form.modelo.trim()) next.modelo = 'Indica el modelo o versión.'
    if (!form.falla.trim()) next.falla = 'Describe la falla o el servicio solicitado.'
    for (const key of ['costo_repuesto', 'costo_total', 'anticipo'] as const) {
      const v = Number(form[key])
      if (!Number.isFinite(v) || v < 0) next[key] = 'Usa un importe válido igual o mayor que cero.'
    }
    if (!editing && numericValue(form.anticipo) > total) next.anticipo = 'El anticipo no puede superar el total.'
    if (!editing && !form.anticipo.trim()) next.anticipo = 'Escribe el anticipo. Usa 0 si aún no pagó nada.'
    setErrors(next)
    const first = Object.keys(next)[0]
    if (first) {
      const el = document.getElementById(`order-${first}`)
      el?.focus()
      el?.scrollIntoView({ block: 'center' })
    }
    setSubmitError('')
    return Object.keys(next).length === 0
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    setSaving(true); setSubmitError('')
    const common = {
      cliente_nombre: form.cliente_nombre.trim(), cliente_tel: form.cliente_tel.trim(),
      categoria: form.categoria, marca: form.marca.trim(), modelo: form.modelo.trim(),
      color: form.color.trim(), imei: form.imei.trim(), pin_pass: form.pin_pass,
      patron: form.patron.trim() || 'Sin patrón', estado_fisico: form.estado_fisico.trim(),
      falla: form.falla.trim(), servicio_nombre: form.servicio_nombre.trim(),
      ubicacion: form.ubicacion.trim() || 'Sin asignar',
      costo_repuesto: numericValue(form.costo_repuesto), costo_total: total,
      metodo_pago: form.metodo_pago, notas_internas: form.notas_internas.trim(),
    }
    try {
      let saved: Orden | null
      if (editing && order) {
        const input: ActualizacionOrden = { ...common, estatus: form.estatus }
        saved = await mobileApi.updateOrder(order.folio, input)
      } else {
        const input: NuevaOrden = { ...common, anticipo: numericValue(form.anticipo) }
        saved = await mobileApi.createOrder(input)
      }
      if (!saved) throw new Error('La orden ya no existe. Actualiza la lista e inténtalo de nuevo.')
      // Confirmación: la orden quedó leída de vuelta del almacenamiento.
      const check = await mobileApi.getOrder(saved.folio)
      if (!check || check.folio !== saved.folio) throw new Error('La orden no se guardó en este teléfono. Vuelve a intentarlo.')
      notify(editing ? `Orden #${String(saved.folio).padStart(4, '0')} actualizada.` : `Orden #${String(saved.folio).padStart(4, '0')} registrada.`)
      refreshAll()
      onSaved(saved)
    } catch (err) {
      setSubmitError(errorMessage(err))
      notify(errorMessage(err), 'error')
    } finally { setSaving(false) }
  }

  if (catalog.loading && !catalog.data) return <LoadingState label="Cargando catálogo y ubicaciones…" />
  if (catalog.error && !catalog.data) return <ErrorState message={catalog.error} onRetry={() => void catalog.reload()} />
  const services = catalog.data?.services ?? []
  const locations = catalog.data?.locations ?? []

  return (
    <form className="order-form" onSubmit={submit} noValidate>
      <Card title="01 · Cliente" description="Datos de contacto para el seguimiento de la reparación.">
        <div className="form-grid two-columns">
          <Field id="order-cliente_nombre" label="Cliente" required error={errors.cliente_nombre}>
            <input id="order-cliente_nombre" className={inputClass} value={form.cliente_nombre} onChange={(e) => set('cliente_nombre', e.target.value)} aria-invalid={Boolean(errors.cliente_nombre)} autoComplete="name" />
          </Field>
          <Field id="order-cliente_tel" label="Teléfono / WhatsApp" required error={errors.cliente_tel}>
            <input id="order-cliente_tel" className={inputClass} value={form.cliente_tel} onChange={(e) => set('cliente_tel', e.target.value)} aria-invalid={Boolean(errors.cliente_tel)} autoComplete="tel" inputMode="tel" />
          </Field>
        </div>
      </Card>

      <Card title="02 · Equipo" description="Identificación y estado físico al recibir.">
        <div className="form-grid three-columns">
          <Field id="order-categoria" label="Categoría">
            <select id="order-categoria" className={selectClass} value={form.categoria} onChange={(e) => setForm((c) => ({ ...c, categoria: e.target.value, marca: '' }))}>
              {CATEGORIAS_EQUIPO.map((c) => <option key={c}>{c}</option>)}
              {!CATEGORIAS_EQUIPO.includes(form.categoria as (typeof CATEGORIAS_EQUIPO)[number]) ? <option>{form.categoria}</option> : null}
            </select>
          </Field>
          <Field id="order-marca" label="Marca / Consola" required error={errors.marca}>
            <input id="order-marca" className={inputClass} list="order-brands" value={form.marca} onChange={(e) => set('marca', e.target.value)} aria-invalid={Boolean(errors.marca)} />
            <datalist id="order-brands">{brands.map((b) => <option key={b} value={b} />)}</datalist>
          </Field>
          <Field id="order-modelo" label="Modelo / Versión" required error={errors.modelo}>
            <input id="order-modelo" className={inputClass} value={form.modelo} onChange={(e) => set('modelo', e.target.value)} aria-invalid={Boolean(errors.modelo)} />
          </Field>
          <Field id="order-color" label="Color"><input id="order-color" className={inputClass} value={form.color} onChange={(e) => set('color', e.target.value)} /></Field>
          <Field id="order-imei" label="IMEI / Número de serie"><input id="order-imei" className={inputClass} value={form.imei} onChange={(e) => set('imei', e.target.value)} /></Field>
          <Field id="order-estado_fisico" label="Estado físico"><input id="order-estado_fisico" className={inputClass} value={form.estado_fisico} onChange={(e) => set('estado_fisico', e.target.value)} placeholder="Golpes, rayones, accesorios…" /></Field>
        </div>
      </Card>

      <Card title="03 · Diagnóstico y servicio" description="Aplica un servicio del catálogo o describe el trabajo manualmente.">
        <div className="form-grid two-columns">
          <Field id="order-service-quick" label="Servicio rápido del catálogo">
            <select id="order-service-quick" className={selectClass} value={serviceId} onChange={(e) => applyService(e.target.value)}>
              <option value="">Seleccionar servicio…</option>
              {services.map((s) => <option key={s.id} value={s.id}>[{s.categoria}] {s.nombre} · {money(s.precio)}</option>)}
            </select>
          </Field>
          <Field id="order-servicio_nombre" label="Nombre del servicio"><input id="order-servicio_nombre" className={inputClass} value={form.servicio_nombre} onChange={(e) => set('servicio_nombre', e.target.value)} /></Field>
          <Field id="order-falla" label="Falla reportada / Servicio solicitado" required error={errors.falla} className="span-two">
            <textarea id="order-falla" className={textareaClass} value={form.falla} onChange={(e) => set('falla', e.target.value)} aria-invalid={Boolean(errors.falla)} rows={3} />
          </Field>
          <Field id="order-ubicacion" label="Ubicación física">
            <select id="order-ubicacion" className={selectClass} value={form.ubicacion} onChange={(e) => set('ubicacion', e.target.value)}>
              <option value="Sin asignar">Sin asignar</option>
              {locations.map((l) => <option key={l.id} value={l.nombre}>{l.nombre}</option>)}
              {form.ubicacion !== 'Sin asignar' && !locations.some((l) => l.nombre === form.ubicacion) ? <option>{form.ubicacion}</option> : null}
            </select>
          </Field>
          {editing ? (
            <Field id="order-estatus" label="Estado de la orden">
              <select id="order-estatus" className={selectClass} value={form.estatus} onChange={(e) => set('estatus', e.target.value as OrderStatus)}>{ESTATUS_ORDEN.map((s) => <option key={s}>{s}</option>)}</select>
            </Field>
          ) : <div className="initial-status"><span>Estado inicial</span><strong>Recibido</strong></div>}
        </div>
      </Card>

      <Card title="04 · Clave y patrón" description="Datos de acceso proporcionados voluntariamente por el cliente.">
        <div className="form-grid two-columns">
          <Field id="order-pin_pass" label="PIN / Contraseña escrita"><input id="order-pin_pass" className={inputClass} value={form.pin_pass} onChange={(e) => set('pin_pass', e.target.value)} autoComplete="off" /></Field>
          <PatternInput id="order-patron" value={form.patron} onChange={(v) => set('patron', v)} disabled={saving} />
        </div>
      </Card>

      <Card title="05 · Importes y notas" description="El saldo se calcula con el total menos los pagos registrados.">
        <div className="form-grid three-columns">
          <Field id="order-costo_repuesto" label="Costo del repuesto" error={errors.costo_repuesto}><input id="order-costo_repuesto" type="number" min="0" step="0.01" className={inputClass} value={form.costo_repuesto} onChange={(e) => set('costo_repuesto', e.target.value)} /></Field>
          <Field id="order-costo_total" label="Costo total" error={errors.costo_total}><input id="order-costo_total" type="number" min="0" step="0.01" className={inputClass} value={form.costo_total} onChange={(e) => set('costo_total', e.target.value)} /></Field>
          {!editing ? (
            <Field id="order-anticipo" label="Anticipo" error={errors.anticipo}><input id="order-anticipo" type="number" min="0" step="0.01" className={inputClass} value={form.anticipo} onChange={(e) => set('anticipo', e.target.value)} /></Field>
          ) : <div className="calculated-field"><span>Pagos registrados</span><strong>{money(order?.anticipo ?? 0)}</strong><small>Se modifican desde el historial de abonos.</small></div>}
          <Field id="order-metodo_pago" label={editing ? 'Método de pago preferido' : 'Método del anticipo'}>
            <select id="order-metodo_pago" className={selectClass} value={form.metodo_pago} onChange={(e) => set('metodo_pago', e.target.value)}>
              {METODOS_PAGO.map((m) => <option key={m}>{m}</option>)}
              {!METODOS_PAGO.includes(form.metodo_pago as (typeof METODOS_PAGO)[number]) ? <option>{form.metodo_pago}</option> : null}
            </select>
          </Field>
          <div className="calculated-field balance"><span>Saldo restante</span><strong>{money(saldo)}</strong><small>Cálculo en tiempo real.</small></div>
          <Field id="order-notas_internas" label="Notas internas" className="span-three"><textarea id="order-notas_internas" className={textareaClass} rows={3} value={form.notas_internas} onChange={(e) => set('notas_internas', e.target.value)} /></Field>
        </div>
      </Card>

      <InlineError message={submitError} />
      <div className="form-actions sticky-actions">
        {onCancel ? <Button onClick={onCancel} disabled={saving}>Cancelar</Button> : <Button icon={Trash2} onClick={() => { setForm(blankForm()); setServiceId(''); setErrors({}); setSubmitError('') }} disabled={saving}>Limpiar formulario</Button>}
        <Button type="submit" variant="primary" icon={Save} loading={saving}>{editing ? 'Guardar cambios' : 'Guardar orden'}</Button>
      </div>
    </form>
  )
}
