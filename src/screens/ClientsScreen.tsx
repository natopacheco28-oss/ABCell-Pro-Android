import { Search } from 'lucide-react'
import { useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { folio, money } from '../lib/format'
import { Button } from '../components/ui/Button'
import { Field, inputClass } from '../components/ui/Field'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback'
import { Card, PageHeader } from '../components/ui/Page'
import { StatusBadge } from '../components/ui/StatusBadge'
import { mobileApi } from '../mobile/storage'
import type { ClienteResumen } from '../shared/api'

export function ClientsScreen() {
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState<ClienteResumen | null>(null)
  const { selectOrder, navigate, refreshVersion } = useWorkspace()
  const remote = useRemote(() => mobileApi.listClients(search), [search, refreshVersion])
  const clientOrders = useRemote(
    () => selected ? mobileApi.ordersByClient({ nombre: selected.nombre, telefono: selected.telefono }) : Promise.resolve([]),
    [selected, refreshVersion],
  )

  return (
    <div className="page">
      <PageHeader eyebrow="Taller" title="Clientes" description="Resumen calculado desde las órdenes registradas." />
      <Card>
        <Field id="clients-search" label="Buscar cliente">
          <div className="input-with-icon"><Search size={16} aria-hidden="true" /><input id="clients-search" className={inputClass} value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre o teléfono…" /></div>
        </Field>
      </Card>
      {remote.loading && !remote.data ? <LoadingState label="Cargando clientes…" /> : null}
      {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
      {!remote.loading && (remote.data?.length ?? 0) === 0 ? <EmptyState title="Sin clientes" description="Los clientes aparecerán al crear órdenes." /> : null}
      <div className="mobile-list">
        {(remote.data ?? []).map((c) => (
          <button type="button" key={c.id} className={`mobile-row${selected?.id === c.id ? ' selected' : ''}`} onClick={() => setSelected(selected?.id === c.id ? null : c)} aria-pressed={selected?.id === c.id}>
            <span className="mobile-row-main"><strong>{c.nombre}</strong><small>{c.telefono || 'Sin teléfono'} · {c.total_ordenes} órdenes</small></span>
            <span className="mobile-row-meta">{money(c.total_facturado)}<small>Saldo {money(c.saldo_pendiente)}</small></span>
          </button>
        ))}
      </div>
      {selected ? (
        <Card title={selected.nombre} description={`${selected.telefono || 'Sin teléfono'} · Toca una orden para abrirla.`}>
          {clientOrders.loading ? <LoadingState label="Cargando órdenes del cliente…" /> : null}
          {clientOrders.error ? <ErrorState message={clientOrders.error} onRetry={() => void clientOrders.reload()} /> : null}
          <div className="mobile-list">
            {(clientOrders.data ?? []).map((o) => (
              <button type="button" key={o.folio} className="mobile-row" onClick={() => { selectOrder(o.folio); navigate('orders') }}>
                <span className="mobile-row-main"><strong>{folio(o.folio)} · {o.marca} {o.modelo}</strong><small>{o.falla}</small></span>
                <span className="mobile-row-meta">{money(o.saldo)}<StatusBadge status={o.estatus} /></span>
              </button>
            ))}
          </div>
          {!clientOrders.loading && (clientOrders.data?.length ?? 0) === 0 ? <EmptyState title="Sin órdenes" description="Este cliente aún no tiene órdenes." /> : null}
          <div className="button-row"><Button onClick={() => navigate('new-order')}>Nueva orden</Button></div>
        </Card>
      ) : null}
    </div>
  )
}
