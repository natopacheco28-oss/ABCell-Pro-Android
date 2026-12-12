import { Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { CATEGORIAS_EQUIPO, ESTATUS_ORDEN, ETAPAS } from '../lib/constants'
import { folio, money } from '../lib/format'
import { Button } from '../components/ui/Button'
import { Field, inputClass, selectClass } from '../components/ui/Field'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback'
import { Card, PageHeader, Tabs } from '../components/ui/Page'
import { StatusBadge } from '../components/ui/StatusBadge'
import { mobileApi } from '../mobile/storage'

export function OrdersScreen() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('Todos')
  const [category, setCategory] = useState('Todas')
  const [stage, setStage] = useState('Todas')
  const { selectedFolio, selectOrder, navigate, refreshVersion } = useWorkspace()
  const remote = useRemote(
    () => mobileApi.listOrders({ busqueda: search, estatus: status, categoria: category }),
    [search, status, category, refreshVersion],
  )
  const orders = useMemo(() => {
    const list = remote.data ?? []
    const sel = ETAPAS.find((i) => i.id === stage) ?? ETAPAS[0]
    if (!sel || sel.statuses.length === 0) return list
    const allowed = new Set<string>(sel.statuses as readonly string[])
    return list.filter((o) => allowed.has(o.estatus))
  }, [remote.data, stage])

  return (
    <div className="page">
      <PageHeader eyebrow="Taller" title="Órdenes" description="Busca por folio, cliente, teléfono, equipo o falla." actions={<Button variant="primary" icon={Plus} onClick={() => navigate('new-order')}>Nueva orden</Button>} />
      <Card className="filter-card">
        <div className="filters-grid">
          <Field id="orders-search" label="Buscar"><div className="input-with-icon"><Search size={16} aria-hidden="true" /><input id="orders-search" className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Folio, cliente, equipo…" /></div></Field>
          <Field id="orders-status" label="Estatus"><select id="orders-status" className={selectClass} value={status} onChange={(e) => setStatus(e.target.value)}><option>Todos</option>{ESTATUS_ORDEN.map((s) => <option key={s}>{s}</option>)}</select></Field>
          <Field id="orders-category" label="Categoría"><select id="orders-category" className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}><option>Todas</option>{CATEGORIAS_EQUIPO.map((c) => <option key={c}>{c}</option>)}</select></Field>
        </div>
        <Tabs label="Etapa de la orden" items={ETAPAS.map((e) => ({ id: e.id, label: e.label }))} value={stage} onChange={setStage} />
      </Card>
      {remote.loading && !remote.data ? <LoadingState label="Cargando órdenes…" /> : null}
      {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
      {!remote.loading && orders.length === 0 ? <EmptyState title="Sin órdenes" description="Ajusta los filtros o crea una nueva orden." /> : null}
      <div className="mobile-list">
        {orders.map((o) => (
          <button
            type="button"
            key={o.folio}
            className={`mobile-row${selectedFolio === o.folio ? ' selected' : ''}`}
            onClick={() => selectOrder(selectedFolio === o.folio ? null : o.folio)}
            aria-pressed={selectedFolio === o.folio}
          >
            <span className="mobile-row-main">
              <strong>{folio(o.folio)} · {o.marca} {o.modelo}</strong>
              <small>{o.cliente_nombre} · {o.falla}</small>
            </span>
            <span className="mobile-row-meta">{money(o.saldo)}<StatusBadge status={o.estatus} /></span>
          </button>
        ))}
      </div>
      <p className="screen-footnote">Toca una orden para abrir su detalle abajo. Los cambios se guardan en este dispositivo.</p>
    </div>
  )
}
