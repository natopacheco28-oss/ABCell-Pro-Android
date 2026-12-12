import { FileText, Plus, Printer, Save, Trash2 } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { errorMessage, type ConfiguracionTaller, type Nota } from '../shared/api'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { formatDate } from '../lib/format'
import { Button, IconButton } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Field, inputClass, textareaClass } from '../components/ui/Field'
import { EmptyState, ErrorState, InlineError, LoadingState } from '../components/ui/Feedback'
import { Card, PageHeader } from '../components/ui/Page'
import { PrintNoteMenu } from '../components/print/PrintMenu'
import { mobileApi } from '../mobile/storage'

const emptyCfg: ConfiguracionTaller = {
  nombre_establecimiento: 'ABCell', telefono: '', direccion: '', logo_path: '', logo_data_url: '',
  politicas_garantia: '', texto_agradecimiento: '', simbolo_moneda: '$', codigo_pais: '52',
  plantilla_recibido: '', plantilla_listo: '', plantilla_recordatorio: '', plantilla_custom: '', theme: 'dark',
}

export function NotesScreen() {
  const { notify, refreshVersion, refreshAll } = useWorkspace()
  const remote = useRemote(() => mobileApi.listNotes(), [refreshVersion])
  const cfgRemote = useRemote(() => mobileApi.getConfig(), [refreshVersion])
  const cfg = cfgRemote.data ?? emptyCfg
  const [editing, setEditing] = useState<Nota | null>(null)
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [printFor, setPrintFor] = useState<Nota | null>(null)
  const [deleting, setDeleting] = useState<Nota | null>(null)
  const [deleteError, setDeleteError] = useState('')
  const [deleteBusy, setDeleteBusy] = useState(false)

  const startNew = () => { setEditing(null); setTitle(''); setBody(''); setError('') }
  const startEdit = (n: Nota) => { setEditing(n); setTitle(n.titulo); setBody(n.cuerpo); setError('') }

  const save = async (e: FormEvent) => {
    e.preventDefault()
    if (!title.trim() && !body.trim()) { setError('Escribe un título o el contenido de la nota.'); return }
    setBusy(true); setError('')
    try {
      if (editing) await mobileApi.updateNote(editing.id, { titulo: title, cuerpo: body })
      else await mobileApi.createNote({ titulo: title || 'Sin título', cuerpo: body })
      notify(editing ? 'Nota guardada.' : 'Nota creada y guardada.')
      startNew(); refreshAll(); void remote.reload()
    } catch (reason) { setError(errorMessage(reason)) } finally { setBusy(false) }
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Taller" title="Notas" description="Notas rápidas del taller. Guárdalas e imprímelas cuando quieras." />
      <Card title={editing ? 'Editar nota' : 'Nueva nota'} description="Escribe el texto y guarda. Luego puedes imprimirla por Bluetooth 58/80 mm.">
        <form onSubmit={(e) => void save(e)} noValidate>
          <div className="form-grid">
            <Field id="note-title" label="Título" required><input id="note-title" className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ej. Revisar inventario" /></Field>
            <Field id="note-body" label="Contenido"><textarea id="note-body" className={textareaClass} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Escribe el contenido de la nota…" /></Field>
          </div>
          <InlineError message={error} />
          <div className="button-row">
            <Button type="submit" variant="primary" icon={Save} loading={busy}>{editing ? 'Guardar cambios' : 'Guardar nota'}</Button>
            {editing ? <Button onClick={startNew}>Nueva nota</Button> : null}
          </div>
        </form>
      </Card>

      {remote.loading && !remote.data ? <LoadingState label="Cargando notas…" /> : null}
      {remote.error ? <ErrorState message={remote.error} onRetry={() => void remote.reload()} /> : null}
      {!remote.loading && (remote.data?.length ?? 0) === 0 ? <EmptyState title="Sin notas" description="Crea tu primera nota arriba." icon={<FileText size={28} aria-hidden="true" />} /> : null}

      <div className="mobile-list">
        {(remote.data ?? []).map((n) => (
          <article key={n.id} className="mobile-card-row note-row">
            <div className="mobile-row-main">
              <strong>{n.titulo}</strong>
              <small>{n.cuerpo || 'Sin contenido'} · {formatDate(n.fecha, true)}</small>
            </div>
            <span className="row-actions">
              <Button icon={Printer} onClick={() => setPrintFor(n)}>Imprimir</Button>
              <Button icon={Plus} onClick={() => startEdit(n)}>Editar</Button>
              <IconButton variant="danger" icon={Trash2} label={`Borrar ${n.titulo}`} onClick={() => { setDeleting(n); setDeleteError('') }} />
            </span>
          </article>
        ))}
      </div>

      {printFor ? (
        <PrintNoteMenu
          note={printFor} cfg={cfg} open={printFor !== null}
          onClose={() => setPrintFor(null)}
          onDone={(msg) => { notify(msg); setPrintFor(null) }}
        />
      ) : null}

      <ConfirmDialog
        open={deleting !== null} title="Borrar nota" description={deleting ? `Se borrará «${deleting.titulo}».` : ''}
        confirmLabel="Borrar nota" danger requireCode loading={deleteBusy} error={deleteError}
        onClose={() => { setDeleting(null); setDeleteError('') }}
        onConfirm={(code) => {
          if (!deleting) return
          setDeleteBusy(true); setDeleteError('')
          void mobileApi.removeNote(deleting.id, code).then((r) => {
            if (!r.ok) throw new Error(r.message)
            notify(r.message); setDeleting(null); refreshAll(); void remote.reload()
            if (editing?.id === deleting.id) startNew()
          }).catch((e: unknown) => setDeleteError(errorMessage(e))).finally(() => setDeleteBusy(false))
        }}
      />
    </div>
  )
}
