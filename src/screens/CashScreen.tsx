import { Search, WalletCards } from 'lucide-react'
import { useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { METODOS_PAGO } from '../lib/constants'
import { folio, formatDate, localDateInput, money, monthStartInput } from '../lib/format'
import { Field, inputClass, selectClass } from '../components/ui/Field'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback'
import { Card, MetricCard, PageHeader } from '../components/ui/Page'
import { mobileApi } from '../mobile/storage'

export function CashScreen() {
  const [desde, setDesde] = useState(monthStartInput())
  const [hasta, setHasta] = useState(localDateInput())
  const [metodo, setMetodo] = useState('Todos')
  const [busqueda, setBusqueda] = useState('')
  const { selectOrder, navigate, refreshVersion } = useWorkspace()
  const remote = useRemote(
    () => Promise.all([
      mobileApi.financeReport(),
      mobileApi.paymentHistory({ desde, hasta, metodo_pago: metodo, busqueda }),
    ]).then(([report, payments]) => ({ report, payments })),
    [desde, hasta, metodo, busqueda, refreshVersion],
  )

  return (
    <div className="page">
      <PageHeader eyebrow="Caja" title="Caja y finanzas" description="Ingresos, saldos y ganancia calculados desde pagos y órdenes." />
      {remote.loading && !remote.data ? <LoadingState label="Cargando caja…" /> : null}
      {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
      {remote.data ? <>
        <div className="metrics-grid four">
          <MetricCard label="Ingresos hoy" value={money(remote.data.report.ingresos_diarios)} detail="Pagos de hoy" icon={WalletCards} tone="success" />
          <MetricCard label="Ingresos del mes" value={money(remote.data.report.ingresos_mensuales)} detail="Pagos del mes actual" icon={WalletCards} />
          <MetricCard label="Saldos pendientes" value={money(remote.data.report.saldos_pendientes)} detail="Órdenes activas" icon={WalletCards} tone="warning" />
          <MetricCard label="Ganancia (total − repuestos)" value={money(remote.data.report.ganancia_neta_mes)} detail="Suma de todas las categorías" icon={WalletCards} />
        </div>
        <Card title="Reporte por categoría" description="Facturado por tipo de equipo.">
          {remote.data.report.por_categoria.length ? (
            <div className="mobile-list">
              {remote.data.report.por_categoria.map((c) => (
                <div key={c.categoria} className="mobile-row static-row">
                  <span className="mobile-row-main"><strong>{c.categoria}</strong><small>{c.ordenes} órdenes · Repuestos {money(c.costo_rep)}</small></span>
                  <span className="mobile-row-meta">{money(c.facturado)}<small>Ganancia {money(c.ganancia)}</small></span>
                </div>
              ))}
            </div>
          ) : <EmptyState title="Sin datos" description="Aún no hay órdenes registradas." />}
        </Card>
      </> : null}
      <Card title="Historial de pagos" description="Filtra por fecha, método o cliente.">
        <div className="filters-grid">
          <Field id="cash-desde" label="Desde"><input id="cash-desde" type="date" className={inputClass} value={desde} onChange={(e) => setDesde(e.target.value)} /></Field>
          <Field id="cash-hasta" label="Hasta"><input id="cash-hasta" type="date" className={inputClass} value={hasta} onChange={(e) => setHasta(e.target.value)} /></Field>
          <Field id="cash-metodo" label="Método"><select id="cash-metodo" className={selectClass} value={metodo} onChange={(e) => setMetodo(e.target.value)}><option>Todos</option>{METODOS_PAGO.map((m) => <option key={m}>{m}</option>)}</select></Field>
          <Field id="cash-busqueda" label="Buscar"><div className="input-with-icon"><Search size={16} aria-hidden="true" /><input id="cash-busqueda" className={inputClass} value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Folio o cliente…" /></div></Field>
        </div>
        {remote.data && remote.data.payments.length === 0 ? <EmptyState title="Sin pagos en el periodo" description="Ajusta las fechas o registra un abono desde una orden." /> : null}
        <div className="mobile-list">
          {(remote.data?.payments ?? []).map((p) => (
            <button type="button" key={p.id} className="mobile-row" onClick={() => { selectOrder(p.folio); navigate('orders') }}>
              <span className="mobile-row-main"><strong>{folio(p.folio)} · {p.cliente_nombre}</strong><small>{p.equipo} · {formatDate(p.fecha, true)} · {p.metodo_pago}</small></span>
              <strong>{money(p.monto)}</strong>
            </button>
          ))}
        </div>
      </Card>
    </div>
  )
}
