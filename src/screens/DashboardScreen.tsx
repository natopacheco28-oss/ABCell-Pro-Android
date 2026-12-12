import { AlertTriangle, ArrowRight, CheckCircle2, ClipboardList, Clock3, Plus, WalletCards } from 'lucide-react'
import { useState } from 'react'
import { CATEGORIAS_EQUIPO } from '../lib/constants'
import { folio, formatDate, money } from '../lib/format'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { Button } from '../components/ui/Button'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback'
import { Card, MetricCard, PageHeader } from '../components/ui/Page'
import { Field, selectClass } from '../components/ui/Field'
import { StatusBadge } from '../components/ui/StatusBadge'
import { mobileApi } from '../mobile/storage'

export function DashboardScreen() {
  const [category, setCategory] = useState('Todas')
  const { navigate, selectOrder, refreshVersion } = useWorkspace()
  const remote = useRemote(() => mobileApi.metrics(category), [category, refreshVersion])
  const metrics = remote.data
  const openOrder = (v: number) => { selectOrder(v); navigate('orders') }

  return (
    <div className="page dashboard-page">
      <PageHeader eyebrow="Resumen operativo" title="Panel del taller" description="Órdenes, entregas y saldos calculados desde los datos locales." actions={<Button variant="primary" icon={Plus} onClick={() => navigate('new-order')}>Nueva orden</Button>} />
      <Card className="filter-card"><Field id="dashboard-category" label="Categoría del resumen"><select id="dashboard-category" className={selectClass} value={category} onChange={(e) => setCategory(e.target.value)}><option>Todas</option>{CATEGORIAS_EQUIPO.map((i) => <option key={i}>{i}</option>)}</select></Field></Card>
      {remote.loading && !metrics ? <LoadingState label="Calculando métricas…" /> : null}
      {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
      {metrics ? <>
        <div className="metrics-grid five">
          <MetricCard label="Órdenes activas" value={metrics.activas} detail="Excluye entregadas y canceladas" icon={ClipboardList} />
          <MetricCard label="Listas para entregar" value={metrics.por_entregar} detail="Equipos con trabajo concluido" icon={CheckCircle2} tone="success" />
          <MetricCard label="7 días o más" value={metrics.guardados_7} detail="Activas que requieren seguimiento" icon={Clock3} tone="warning" />
          <MetricCard label="Anticipos acumulados" value={money(metrics.anticipos_totales)} detail="Pagos registrados en las órdenes" icon={WalletCards} />
          <MetricCard label="Saldos pendientes" value={money(metrics.saldos_pendientes)} detail="Únicamente órdenes activas" icon={AlertTriangle} tone="danger" />
        </div>
        <div className="dashboard-columns">
          <Card title="Próximas entregas" description="Órdenes marcadas como listas para entregar.">
            {metrics.lista_por_entregar.length ? (
              <div className="mobile-list">
                {metrics.lista_por_entregar.map((o) => (
                  <button type="button" key={o.folio} className="mobile-row" onClick={() => openOrder(o.folio)}>
                    <span><strong>{folio(o.folio)} · {o.marca} {o.modelo}</strong><small>{o.falla} · {o.cliente_nombre}</small></span>
                    <span className="mobile-row-meta">{money(o.saldo)}<small>{formatDate(o.fecha_ingreso)}</small></span>
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                ))}
              </div>
            ) : <EmptyState title="No hay entregas pendientes" description="Cuando una orden cambie a «Listo para entregar» aparecerá aquí." />}
          </Card>
          <Card title="Actividad reciente" description="Últimas órdenes registradas o actualizadas.">
            {metrics.actividad_reciente.length ? (
              <div className="activity-list">
                {metrics.actividad_reciente.slice(0, 8).map((o) => (
                  <button type="button" key={o.folio} onClick={() => openOrder(o.folio)}>
                    <span className="activity-folio">{folio(o.folio)}</span>
                    <span><strong>{o.marca} {o.modelo}</strong><small>{o.cliente_nombre}</small></span>
                    <StatusBadge status={o.estatus} />
                  </button>
                ))}
              </div>
            ) : <EmptyState title="Sin actividad" description="Las nuevas órdenes aparecerán en esta sección." />}
          </Card>
        </div>
      </> : null}
    </div>
  )
}
