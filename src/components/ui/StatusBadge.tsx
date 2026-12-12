import type { OrderStatus } from '../../shared/api'

export function StatusBadge({ status }: { status: OrderStatus | string }) {
  const className = status === 'Entregado' ? 'success'
    : status === 'Cancelado' ? 'danger'
    : status === 'Listo para entregar' ? 'ready'
    : status === 'En reparación' || status === 'En diagnóstico' ? 'info'
    : 'warning'
  return <span className={`badge badge-${className}`}>{status}</span>
}

export function StockBadge({ stock, minimum }: { stock: number; minimum: number }) {
  if (stock <= 0) return <span className="badge badge-danger">Agotado</span>
  if (stock <= minimum) return <span className="badge badge-warning">{stock} · Bajo</span>
  return <span className="badge badge-success">{stock} disponibles</span>
}
