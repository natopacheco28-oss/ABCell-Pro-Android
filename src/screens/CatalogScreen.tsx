import { MapPin, Plus, Trash2, Edit3, Wrench } from 'lucide-react'
import { useState } from 'react'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { money } from '../lib/format'
import { LocationDialog, ServiceDialog } from '../components/catalog/CatalogDialogs'
import { Button, IconButton } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { EmptyState, ErrorState, LoadingState } from '../components/ui/Feedback'
import { Card, PageHeader } from '../components/ui/Page'
import { mobileApi } from '../mobile/storage'
import type { ServicioCatalogo, Ubicacion } from '../shared/api'

export function CatalogScreen() {
  const [serviceDialog, setServiceDialog] = useState<ServicioCatalogo | 'new' | null>(null)
  const [locationDialog, setLocationDialog] = useState<Ubicacion | 'new' | null>(null)
  const [deleting, setDeleting] = useState<{ kind: 'service' | 'location'; value: ServicioCatalogo | Ubicacion } | null>(null)
  const [busy, setBusy] = useState(false)
  const [deleteError, setDeleteError] = useState('')
  const { notify, refreshVersion, refreshAll } = useWorkspace()
  const remote = useRemote(
    () => Promise.all([mobileApi.listServices(false), mobileApi.listLocations(false)]).then(([services, locations]) => ({ services, locations })),
    [refreshVersion],
  )
  const reload = () => { refreshAll(); void remote.reload() }

  return (
    <div className="page">
      <PageHeader eyebrow="Taller" title="Catálogo / Ubicaciones" description="Servicios rápidos y lugares físicos del taller." />
      {remote.loading && !remote.data ? <LoadingState label="Cargando catálogo…" /> : null}
      {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
      {remote.data ? <>
        <Card title="Servicios" description="Precios sugeridos para nuevas órdenes." actions={<Button icon={Plus} onClick={() => setServiceDialog('new')}>Nuevo servicio</Button>}>
          {remote.data.services.length === 0 ? <EmptyState title="Sin servicios" description="Crea el primer servicio del catálogo." /> : (
            <div className="mobile-list">
              {remote.data.services.map((s) => (
                <article key={s.id} className="mobile-card-row">
                  <div className="mobile-row-main"><strong>{s.nombre}</strong><small>{s.categoria} · {s.marca || '—'} {s.modelo || ''} · {s.activo ? 'Activo' : 'Inactivo'}</small></div>
                  <strong>{money(s.precio)}</strong>
                  <span className="row-actions">
                    <IconButton icon={Edit3} label={`Editar ${s.nombre}`} onClick={() => setServiceDialog(s)} />
                    <IconButton variant="danger" icon={Trash2} label={`Eliminar ${s.nombre}`} onClick={() => { setDeleting({ kind: 'service', value: s }); setDeleteError('') }} />
                  </span>
                </article>
              ))}
            </div>
          )}
        </Card>
        <Card title="Ubicaciones" description="Dónde se guarda cada equipo." actions={<Button icon={Plus} onClick={() => setLocationDialog('new')}>Nueva ubicación</Button>}>
          {remote.data.locations.length === 0 ? <EmptyState title="Sin ubicaciones" description="Crea una ubicación para organizar los equipos." /> : (
            <div className="mobile-list">
              {remote.data.locations.map((l) => (
                <article key={l.id} className="mobile-card-row">
                  <div className="mobile-row-main"><strong><MapPin size={14} aria-hidden="true" /> {l.nombre}</strong><small>{l.tipo} · {l.descripcion || 'Sin descripción'} · {l.activo ? 'Activa' : 'Inactiva'}</small></div>
                  <span className="row-actions">
                    <IconButton icon={Edit3} label={`Editar ${l.nombre}`} onClick={() => setLocationDialog(l)} />
                    <IconButton variant="danger" icon={Trash2} label={`Eliminar ${l.nombre}`} onClick={() => { setDeleting({ kind: 'location', value: l }); setDeleteError('') }} />
                  </span>
                </article>
              ))}
            </div>
          )}
        </Card>
      </> : null}
      <p className="screen-footnote"><Wrench size={15} aria-hidden="true" /> Los cambios se reflejan en los formularios de órdenes.</p>
      {serviceDialog !== null ? <ServiceDialog service={serviceDialog === 'new' ? null : serviceDialog} onClose={() => setServiceDialog(null)} onSaved={() => { setServiceDialog(null); notify('Servicio guardado.'); reload() }} /> : null}
      {locationDialog !== null ? <LocationDialog location={locationDialog === 'new' ? null : locationDialog} onClose={() => setLocationDialog(null)} onSaved={() => { setLocationDialog(null); notify('Ubicación guardada.'); reload() }} /> : null}
      <ConfirmDialog
        open={deleting !== null}
        title={deleting?.kind === 'service' ? 'Eliminar servicio' : 'Eliminar ubicación'}
        description={deleting ? `Se eliminará «${'nombre' in deleting.value ? deleting.value.nombre : ''}».` : ''}
        confirmLabel="Eliminar" danger requireCode loading={busy} error={deleteError}
        onClose={() => { setDeleting(null); setDeleteError('') }}
        onConfirm={(code) => {
          if (!deleting) return
          setBusy(true); setDeleteError('')
          const req = deleting.kind === 'service'
            ? mobileApi.removeService((deleting.value as ServicioCatalogo).id, code)
            : mobileApi.removeLocation((deleting.value as Ubicacion).id, code)
          void req.then((r) => {
            if (!r.ok) throw new Error(r.message)
            notify(r.message); setDeleting(null); reload()
          }).catch((e: unknown) => setDeleteError(e instanceof Error ? e.message : String(e))).finally(() => setBusy(false))
        }}
      />
    </div>
  )
}
