import { Save } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { errorMessage, type ProductoInventario, type ProductoInventarioInput } from '../../shared/api'
import { CATEGORIAS_INVENTARIO } from '../../lib/constants'
import { numericValue } from '../../lib/format'
import { useRemote } from '../../hooks/useRemote'
import { mobileApi } from '../../mobile/storage'
import { Button } from '../ui/Button'
import { Field, inputClass, selectClass, textareaClass } from '../ui/Field'
import { InlineError } from '../ui/Feedback'
import { Modal } from '../ui/Modal'

interface Props { product: ProductoInventario | null; onClose: () => void; onSaved: () => void }

export function ProductDialog({ product, onClose, onSaved }: Props) {
  const [form, setForm] = useState<ProductoInventarioInput>(() => ({
    codigo: product?.codigo ?? '', nombre: product?.nombre ?? '', categoria: product?.categoria ?? 'Refacciones',
    marca_modelo: product?.marca_modelo ?? '', stock: product?.stock ?? 0, stock_minimo: product?.stock_minimo ?? 0,
    costo_compra: product?.costo_compra ?? 0, precio_venta: product?.precio_venta ?? 0,
    ubicacion: product?.ubicacion ?? '', notas: product?.notas ?? '',
  }))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const locations = useRemote(() => mobileApi.listLocations(true), [])
  const set = (k: keyof ProductoInventarioInput, v: string | number) => setForm((c) => ({ ...c, [k]: v }))

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!form.nombre.trim()) { setError('Escribe el nombre del producto.'); return }
    setSaving(true); setError('')
    try {
      if (product) await mobileApi.updateInventory(product.id, form)
      else await mobileApi.createInventory(form)
      onSaved()
    } catch (err) { setError(errorMessage(err)) } finally { setSaving(false) }
  }

  return (
    <Modal open title={product ? 'Editar producto' : 'Nuevo producto'} description="El stock también se puede ajustar desde la lista." onClose={onClose} closeDisabled={saving}
      footer={<><Button onClick={onClose} disabled={saving}>Cancelar</Button><Button variant="primary" icon={Save} loading={saving} onClick={() => (document.getElementById('product-form') as HTMLFormElement | null)?.requestSubmit()}>Guardar producto</Button></>}>
      <form id="product-form" onSubmit={(e) => void submit(e)} noValidate>
        <div className="form-grid two-columns">
          <Field id="product-nombre" label="Nombre" required><input id="product-nombre" className={inputClass} value={form.nombre} onChange={(e) => set('nombre', e.target.value)} /></Field>
          <Field id="product-codigo" label="Código"><input id="product-codigo" className={inputClass} value={form.codigo} onChange={(e) => set('codigo', e.target.value)} /></Field>
          <Field id="product-categoria" label="Categoría"><select id="product-categoria" className={selectClass} value={form.categoria} onChange={(e) => set('categoria', e.target.value)}>{CATEGORIAS_INVENTARIO.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field id="product-marca_modelo" label="Marca / Modelo"><input id="product-marca_modelo" className={inputClass} value={form.marca_modelo} onChange={(e) => set('marca_modelo', e.target.value)} /></Field>
          <Field id="product-stock" label="Stock"><input id="product-stock" type="number" min="0" step="1" className={inputClass} value={String(form.stock)} onChange={(e) => set('stock', numericValue(e.target.value))} /></Field>
          <Field id="product-stock_minimo" label="Stock mínimo"><input id="product-stock_minimo" type="number" min="0" step="1" className={inputClass} value={String(form.stock_minimo)} onChange={(e) => set('stock_minimo', numericValue(e.target.value))} /></Field>
          <Field id="product-costo_compra" label="Costo de compra"><input id="product-costo_compra" type="number" min="0" step="0.01" className={inputClass} value={String(form.costo_compra)} onChange={(e) => set('costo_compra', numericValue(e.target.value))} /></Field>
          <Field id="product-precio_venta" label="Precio de venta"><input id="product-precio_venta" type="number" min="0" step="0.01" className={inputClass} value={String(form.precio_venta)} onChange={(e) => set('precio_venta', numericValue(e.target.value))} /></Field>
          <Field id="product-ubicacion" label="Ubicación">
            <input id="product-ubicacion" className={inputClass} list="product-locations" value={form.ubicacion} onChange={(e) => set('ubicacion', e.target.value)} />
            <datalist id="product-locations">{(locations.data ?? []).map((l) => <option key={l.id} value={l.nombre} />)}</datalist>
          </Field>
          <Field id="product-notas" label="Notas" className="span-two"><textarea id="product-notas" className={textareaClass} rows={2} value={form.notas} onChange={(e) => set('notas', e.target.value)} /></Field>
        </div>
        <InlineError message={error} />
      </form>
    </Modal>
  )
}
