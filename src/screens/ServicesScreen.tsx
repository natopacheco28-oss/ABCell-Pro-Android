import { Edit3, Plus, Trash2, Wrench } from 'lucide-react'
import { useState } from 'react'
import type { ServicioCatalogo } from '../shared/api'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { money } from '../lib/format'
import { ServiceDialog } from '../components/catalog/CatalogDialogs'
import { Button, IconButton } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback'
import { Card, PageHeader } from '../components/ui/Page'
import { mobileApi } from '../mobile/storage'

export function ServicesScreen() {
  const { notify, refreshVersion, refreshAll } = useWorkspace()
  const remote = useRemote(() => mobileApi.listServices(false), [refreshVersion])
  const [dialog, setDialog] = useState<ServicioCatalogo | 'new' | null>(null)
  const [deleting, setDeleting] = useState<ServicioCatalogo | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const reload = () => { refreshAll(); void remote.reload() }

  return (
    <div className="page">
      <PageHeader eyebrow="Taller" title="Servicios" description="Servicios rápidos y precios sugeridos para las órdenes." />
      {remote.loading && !remote.data ? <LoadingState label="Cargando servicios…" /> : null}
      {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
      <Card title="Servicios" description="Toca el lápiz para editar. Borrar pide la clave maestra." actions={<Button icon={Plus} onClick={() => setDialog('new')}>Nuevo servicio</Button>}>
        {!remote.loading && (remote.data?.length ?? 0) === 0 && !remote.error ? <EmptyState title="Sin servicios" description="Crea el primer servicio del catálogo." /> : null}
        <div className="mobile-list">
          {(remote.data ?? []).map((s) => (
            <article key={s.id} className="mobile-card-row">
              <div className="mobile-row-main"><strong>{s.nombre}</strong><small>{s.categoria} · {s.marca || '—'} {s.modelo || ''} · {s.activo ? 'Activo' : 'Inactivo'}</small></div>
              <strong>{money(s.precio)}</strong>
              <span className="row-actions">
                <IconButton icon={Edit3} label={`Editar ${s.nombre}`} onClick={() => setDialog(s)} />
                <IconButton variant="danger" icon={Trash2} label={`Eliminar ${s.nombre}`} onClick={() => { setDeleting(s); setDeleteError('') }} />
              </span>
            </article>
          ))}
        </div>
      </Card>
      <p className="screen-footnote"><Wrench size={15} aria-hidden="true" /> Los servicios aparecen en el formulario de órdenes.</p>
      {dialog !== null ? <ServiceDialog service={dialog === 'new' ? null : dialog} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); notify('Servicio guardado.'); reload() }} /> : null}
      <ConfirmDialog
        open={deleting !== null} title="Eliminar servicio" description={deleting ? `Se eliminará «${deleting.nombre}».` : ''}
        confirmLabel="Eliminar servicio" danger requireCode loading={busy} error={deleteError}
        onClose={() => { setDeleting(null); setDeleteError('') }}
        onConfirm={(code) => {
          if (!deleting) return
          setBusy(true); setDeleteError('')
          void mobileApi.removeService(deleting.id, code).then((r) => {
            if (!r.ok) throw new Error(r.message)
            notify(r.message); setDeleting(null); reload()
          }).catch((e: unknown) => setDeleteError(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false))
        }}
      />
    </div>
  )
}
