import { Save } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { errorMessage, type ServicioCatalogo, type ServicioInput, type Ubicacion, type UbicacionInput } from '../../shared/api'
import { CATEGORIAS_EQUIPO } from '../../lib/constants'
import { money, numericValue } from '../../lib/format'
import { mobileApi } from '../../mobile/storage'
import { Button } from '../ui/Button'
import { Field, inputClass, selectClass } from '../ui/Field'
import { InlineError } from '../ui/Feedback'
import { Modal } from '../ui/Modal'

interface ServiceProps { service: ServicioCatalogo | null; onClose: () => void; onSaved: () => void }
export function ServiceDialog({ service, onClose, onSaved }: ServiceProps) {
  const [form, setForm] = useState<ServicioInput>(() => ({
    categoria: service?.categoria ?? 'Celulares', marca: service?.marca ?? '', modelo: service?.modelo ?? '',
    nombre: service?.nombre ?? '', precio: service?.precio ?? 0, activo: service?.activo ?? true,
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.nombre.trim()) { setError('Escribe el nombre del servicio.'); return }
    if (!Number.isFinite(form.precio) || form.precio < 0) { setError('El precio debe ser igual o mayor que cero.'); return }
    setSaving(true); setError('')
    try {
      if (service) await mobileApi.updateService(service.id, form)
      else await mobileApi.createService(form)
      onSaved()
    } catch (err) { setError(errorMessage(err)) } finally { setSaving(false) }
  }
  return (
    <Modal open title={service ? 'Editar servicio' : 'Nuevo servicio'} description="Se ofrecerá en el formulario de nuevas órdenes." onClose={onClose} closeDisabled={saving}
      footer={<><Button onClick={onClose} disabled={saving}>Cancelar</Button><Button variant="primary" icon={Save} loading={saving} onClick={() => (document.getElementById('service-form') as HTMLFormElement | null)?.requestSubmit()}>Guardar servicio</Button></>}>
      <form id="service-form" onSubmit={(e) => void submit(e)} noValidate>
        <div className="form-grid two-columns">
          <Field id="service-nombre" label="Nombre del servicio" required><input id="service-nombre" className={inputClass} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></Field>
          <Field id="service-precio" label="Precio" required><input id="service-precio" type="number" min="0" step="0.01" className={inputClass} value={String(form.precio)} onChange={(e) => setForm({ ...form, precio: numericValue(e.target.value) })} /></Field>
          <Field id="service-categoria" label="Categoría"><select id="service-categoria" className={selectClass} value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>{CATEGORIAS_EQUIPO.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field id="service-marca" label="Marca"><input id="service-marca" className={inputClass} value={form.marca} onChange={(e) => setForm({ ...form, marca: e.target.value })} /></Field>
          <Field id="service-modelo" label="Modelo"><input id="service-modelo" className={inputClass} value={form.modelo} onChange={(e) => setForm({ ...form, modelo: e.target.value })} /></Field>
          <label className="checkbox-field"><input type="checkbox" checked={form.activo} onChange={(e) => setForm({ ...form, activo: e.target.checked })} /><span>Activo</span></label>
        </div>
        <InlineError message={error} />
        <p className="muted-text">Precio sugerido: {money(form.precio)}</p>
      </form>
    </Modal>
  )
}

interface LocationProps { location: Ubicacion | null; onClose: () => void; onSaved: () => void }
export function LocationDialog({ location, onClose, onSaved }: LocationProps) {
  const [form, setForm] = useState<UbicacionInput>(() => ({
    nombre: location?.nombre ?? '', tipo: location?.tipo ?? 'Repisa', descripcion: location?.descripcion ?? '',
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.nombre.trim()) { setError('Escribe el nombre de la ubicación.'); return }
    setSaving(true); setError('')
    try {
      if (location) await mobileApi.updateLocation(location.id, form)
      else await mobileApi.createLocation(form)
      onSaved()
    } catch (err) { setError(errorMessage(err)) } finally { setSaving(false) }
  }
  return (
    <Modal open title={location ? 'Editar ubicación' : 'Nueva ubicación'} description="Ayuda a localizar físicamente cada equipo." onClose={onClose} closeDisabled={saving}
      footer={<><Button onClick={onClose} disabled={saving}>Cancelar</Button><Button variant="primary" icon={Save} loading={saving} onClick={() => (document.getElementById('location-form') as HTMLFormElement | null)?.requestSubmit()}>Guardar ubicación</Button></>}>
      <form id="location-form" onSubmit={(e) => void submit(e)} noValidate>
        <div className="form-grid">
          <Field id="location-nombre" label="Nombre" required><input id="location-nombre" className={inputClass} value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} /></Field>
          <Field id="location-tipo" label="Tipo"><input id="location-tipo" className={inputClass} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value })} placeholder="Repisa, vitrina, bodega…" /></Field>
          <Field id="location-descripcion" label="Descripción"><input id="location-descripcion" className={inputClass} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} /></Field>
        </div>
        <InlineError message={error} />
      </form>
    </Modal>
  )
}
