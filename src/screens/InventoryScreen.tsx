import { Boxes, Edit3, Minus, Plus, Search, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { CATEGORIAS_INVENTARIO } from '../lib/constants'
import { money } from '../lib/format'
import { ProductDialog } from '../components/inventory/ProductDialog'
import { Button, IconButton } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Field, inputClass, selectClass } from '../components/ui/Field'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback'
import { Card, MetricCard, PageHeader } from '../components/ui/Page'
import { StockBadge } from '../components/ui/StatusBadge'
import { mobileApi } from '../mobile/storage'
import type { ProductoInventario } from '../shared/api'

export function InventoryScreen() {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('Todas')
  const [stockFilter, setStockFilter] = useState('Todos')
  const [dialog, setDialog] = useState<ProductoInventario | 'new' | null>(null)
  const [deleting, setDeleting] = useState<ProductoInventario | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const { notify, refreshVersion, refreshAll } = useWorkspace()
  const remote = useRemote(
    () => Promise.all([
      mobileApi.listInventory({ busqueda: search, categoria: category }),
      mobileApi.inventorySummary(),
    ]).then(([items, summary]) => ({ items, summary })),
    [search, category, refreshVersion],
  )
  const items = (remote.data?.items ?? []).filter((i) =>
    stockFilter === 'Todos' ? true
    : stockFilter === 'Disponible' ? i.stock > i.stock_minimo
    : stockFilter === 'Stock bajo' ? i.stock > 0 && i.stock <= i.stock_minimo
    : i.stock <= 0)

  const adjust = async (item: ProductoInventario, delta: number) => {
    const r = await mobileApi.adjustStock(item.id, delta)
    if (!r.ok) { notify(r.message, 'error'); return }
    notify('Stock actualizado.')
    await remote.reload(); refreshAll()
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Taller" title="Inventario" description="Refacciones, accesorios y existencias del taller." actions={<Button variant="primary" icon={Plus} onClick={() => setDialog('new')}>Nuevo producto</Button>} />
      {remote.data ? (
        <div className="metrics-grid four">
          <MetricCard label="Productos" value={remote.data.summary.total_productos} detail="Modelos registrados" icon={Boxes} />
          <MetricCard label="Unidades" value={remote.data.summary.unidades_totales} detail="Stock total" icon={Boxes} tone="success" />
          <MetricCard label="Valor" value={money(remote.data.summary.valor_inventario)} detail="A costo de compra" icon={Boxes} />
          <MetricCard label="Bajo / Agotado" value={`${remote.data.summary.stock_bajo} / ${remote.data.summary.agotados}`} detail="Requiere atención" icon={Boxes} tone="warning" />
        </div>
      ) : null}
      <Card>
        <div className="filters-grid">
          <Field id="inv-search" label="Buscar"><div className="input-with-icon"><Search size={16} aria-hidden="true" /><input id="inv-search" className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Código, nombre, modelo…" /></div></Field>
          <Field id="inv-category" label="Categoría"><select id="inv-category" className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}><option>Todas</option>{CATEGORIAS_INVENTARIO.map((c) => <option key={c}>{c}</option>)}</select></Field>
          <Field id="inv-stock" label="Existencia"><select id="inv-stock" className={selectClass} value={stockFilter} onChange={(e) => setStockFilter(e.target.value)}><option>Todos</option><option>Disponible</option><option>Stock bajo</option><option>Agotado</option></select></Field>
        </div>
      </Card>
      {remote.loading && !remote.data ? <LoadingState label="Cargando inventario…" /> : null}
      {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
      {!remote.loading && items.length === 0 ? <EmptyState title="Sin productos" description="Agrega el primer producto del inventario." /> : null}
      <div className="mobile-list">
        {items.map((item) => (
          <article key={item.id} className="mobile-card-row">
            <div className="mobile-row-main">
              <strong>{item.nombre}</strong>
              <small>{item.codigo || 'Sin código'} · {item.marca_modelo || item.categoria} · {money(item.precio_venta)}</small>
            </div>
            <StockBadge stock={item.stock} minimum={item.stock_minimo} />
            <div className="row-actions">
              <IconButton icon={Minus} label={`Quitar uno de ${item.nombre}`} onClick={() => void adjust(item, -1)} />
              <strong className="stock-number">{item.stock}</strong>
              <IconButton icon={Plus} label={`Agregar uno de ${item.nombre}`} onClick={() => void adjust(item, 1)} />
              <IconButton icon={Edit3} label={`Editar ${item.nombre}`} onClick={() => setDialog(item)} />
              <IconButton variant="danger" icon={Trash2} label={`Borrar ${item.nombre}`} onClick={() => { setDeleting(item); setDeleteError('') }} />
            </div>
          </article>
        ))}
      </div>
      {dialog !== null ? (
        <ProductDialog product={dialog === 'new' ? null : dialog} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); notify('Producto guardado.'); refreshAll(); void remote.reload() }} />
      ) : null}
      <ConfirmDialog
        open={deleting !== null} title="Borrar producto" description={deleting ? `Se borrará «${deleting.nombre}».` : ''}
        confirmLabel="Borrar producto" danger requireCode loading={busy} error={deleteError}
        onClose={() => { setDeleting(null); setDeleteError('') }}
        onConfirm={(code) => {
          if (!deleting) return
          setBusy(true); setDeleteError('')
          void mobileApi.removeInventory(deleting.id, code).then((r) => {
            if (!r.ok) throw new Error(r.message)
            notify(r.message); setDeleting(null); refreshAll(); return remote.reload()
          }).catch((e: unknown) => setDeleteError(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false))
        }}
      />
    </div>
  )
}
