import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'

export function PageHeader({ title, description, actions, eyebrow }: { title: string; description?: string; actions?: ReactNode; eyebrow?: string }) {
  return (
    <header className="page-header">
      <div>{eyebrow ? <span className="eyebrow">{eyebrow}</span> : null}<h1>{title}</h1>{description ? <p>{description}</p> : null}</div>
      {actions ? <div className="page-actions">{actions}</div> : null}
    </header>
  )
}

export function Card({ title, description, children, className = '', actions }: { title?: string; description?: string; children: ReactNode; className?: string; actions?: ReactNode }) {
  return (
    <section className={`card ${className}`}>
      {title || actions ? (
        <div className="card-header">
          <div>{title ? <h2>{title}</h2> : null}{description ? <p>{description}</p> : null}</div>
          {actions}
        </div>
      ) : null}
      {children}
    </section>
  )
}

export function MetricCard({ label, value, detail, icon: Icon, tone = 'accent' }: { label: string; value: string | number; detail?: string; icon: LucideIcon; tone?: 'accent' | 'success' | 'warning' | 'danger' }) {
  return (
    <article className={`metric-card metric-${tone}`}>
      <div className="metric-icon"><Icon size={20} aria-hidden="true" /></div>
      <div><span>{label}</span><strong>{value}</strong>{detail ? <small>{detail}</small> : null}</div>
    </article>
  )
}

export function TableFrame({ children, minWidth = 760, label }: { children: ReactNode; minWidth?: number; label: string }) {
  return <div className="table-scroll" tabIndex={0} role="region" aria-label={label}><table style={{ minWidth }}>{children}</table></div>
}

export function Tabs({ items, value, onChange, label }: { items: { id: string; label: string }[]; value: string; onChange: (id: string) => void; label: string }) {
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((item) => (
        <button key={item.id} type="button" role="tab" aria-selected={value === item.id} className={value === item.id ? 'tab active' : 'tab'} onClick={() => onChange(item.id)}>{item.label}</button>
      ))}
    </div>
  )
}
