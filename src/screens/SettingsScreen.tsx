import { Building2, CloudUpload, Download, HardDriveDownload, ImagePlus, Link2, Link2Off, Moon, RefreshCw, Save, Sun, Trash2, Upload, UserPen, UsersRound } from 'lucide-react'
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { errorMessage, type ConfiguracionTaller } from '../shared/api'
import { useWorkspace } from '../context/WorkspaceContext'
import { useRemote } from '../hooks/useRemote'
import { Button } from '../components/ui/Button'
import { ConfirmDialog } from '../components/ui/ConfirmDialog'
import { Field, inputClass, selectClass, textareaClass } from '../components/ui/Field'
import { InlineError, LoadingState } from '../components/ui/Feedback'
import { Card, PageHeader } from '../components/ui/Page'
import { mobileApi } from '../mobile/storage'
import { Drive, type DriveAccount } from '../mobile/driveBridge'
import type { DriveFrequency } from '../shared/api'

function readImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'))
    reader.readAsDataURL(file)
  })
}

export function SettingsScreen() {
  const { theme, changeTheme, notify, refreshAll, session, updateSession } = useWorkspace()
  const configRemote = useRemote(() => mobileApi.getConfig(), [])
  const usersRemote = useRemote(() => mobileApi.listUsers(), [])
  const [form, setForm] = useState<ConfiguracionTaller | null>(null)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  const [editUserOpen, setEditUserOpen] = useState(false)
  const [editUserName, setEditUserName] = useState('')
  const [editCurPass, setEditCurPass] = useState('')
  const [editNewPass, setEditNewPass] = useState('')
  const [deleteUser, setDeleteUser] = useState<string | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [eraseOpen, setEraseOpen] = useState(false)
  const [demoOpen, setDemoOpen] = useState(false)
  const [restoreOpen, setRestoreOpen] = useState(false)
  const [driveAccount, setDriveAccount] = useState<DriveAccount>({ email: '', connected: false })
  const [driveFrequency, setDriveFrequency] = useState<DriveFrequency>('off')
  const [driveTime, setDriveTime] = useState('02:00')
  const [driveLastRun, setDriveLastRun] = useState('')
  const [driveLastResult, setDriveLastResult] = useState('')
  const logoRef = useRef<HTMLInputElement>(null)

  const loadDriveState = async () => {
    try {
      const [account, schedule, local] = await Promise.all([Drive.getStatus(), Drive.getSchedule(), mobileApi.getDriveSchedule()])
      setDriveAccount(account)
      setDriveFrequency((schedule.frequency as DriveFrequency) || local.frequency)
      setDriveTime(schedule.time && schedule.time !== '02:00' ? schedule.time : local.time)
      setDriveLastRun(schedule.lastRun ?? '')
      setDriveLastResult(schedule.lastResult ?? '')
    } catch { /* sin Drive: se muestra sin cuenta */ }
  }
  useEffect(() => { void loadDriveState() }, [])

  const cfg = form ?? configRemote.data
  if (configRemote.loading && !cfg) return <div className="page"><LoadingState label="Cargando configuración…" /></div>

  const run = async (key: string, op: () => Promise<void>) => {
    setBusy(key); setError('')
    try { await op() } catch (e) { setError(errorMessage(e)) } finally { setBusy('') }
  }
  const saveConfig = async (e: FormEvent) => {
    e.preventDefault()
    if (!cfg) return
    await run('save', async () => {
      await mobileApi.updateConfig({ ...cfg, theme })
      notify('Configuración guardada.')
      void configRemote.reload()
    })
  }
  const onLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !cfg) return
    if (!file.type.startsWith('image/')) { setError('Elige una imagen válida para el logo.'); return }
    if (file.size > 2 * 1024 * 1024) { setError('La imagen es muy grande. Elige una menor de 2 MB.'); return }
    try {
      const dataUrl = await readImage(file)
      setForm({ ...cfg, logo_data_url: dataUrl, logo_path: file.name })
      notify('Logo agregado. Guarda la configuración para aplicarlo.')
    } catch (reason) { setError(errorMessage(reason)) }
  }
  const removeLogo = () => { if (cfg) setForm({ ...cfg, logo_data_url: '', logo_path: '' }) }

  return (
    <div className="page settings-page">
      <PageHeader eyebrow="Sistema" title="Configuración" description="Datos del negocio, usuarios, impresoras y respaldo local. Desliza hacia abajo para ver todo." />
      {cfg ? (
        <form onSubmit={(e) => void saveConfig(e)} noValidate>
          <Card title="Datos del negocio" description="Se usan en tickets, notas e impresiones.">
            <div className="business-logo-row">
              {cfg.logo_data_url ? <img className="business-logo" src={cfg.logo_data_url} alt="Logo del negocio" /> : <div className="business-logo business-logo-empty"><Building2 size={26} aria-hidden="true" /></div>}
              <div>
                <p className="muted-text">Logo del negocio: aparece en tickets y notas impresas.</p>
                <div className="button-row">
                  <Button type="button" icon={ImagePlus} onClick={() => logoRef.current?.click()}>Agregar logo</Button>
                  {cfg.logo_data_url ? <Button type="button" variant="danger" icon={Trash2} onClick={removeLogo}>Quitar logo</Button> : null}
                </div>
                <input ref={logoRef} type="file" accept="image/*" className="sr-only" aria-label="Seleccionar logo del negocio" onChange={(e) => void onLogo(e)} />
              </div>
            </div>
            <div className="form-grid two-columns">
              <Field id="set-nombre" label="Nombre del establecimiento"><input id="set-nombre" className={inputClass} value={cfg.nombre_establecimiento} onChange={(e) => setForm({ ...cfg, nombre_establecimiento: e.target.value })} /></Field>
              <Field id="set-telefono" label="Teléfono"><input id="set-telefono" className={inputClass} value={cfg.telefono} onChange={(e) => setForm({ ...cfg, telefono: e.target.value })} inputMode="tel" /></Field>
              <Field id="set-direccion" label="Dirección" className="span-two"><input id="set-direccion" className={inputClass} value={cfg.direccion} onChange={(e) => setForm({ ...cfg, direccion: e.target.value })} /></Field>
              <Field id="set-moneda" label="Símbolo de moneda"><input id="set-moneda" className={inputClass} value={cfg.simbolo_moneda} onChange={(e) => setForm({ ...cfg, simbolo_moneda: e.target.value })} /></Field>
              <Field id="set-pais" label="Código de país (WhatsApp)"><input id="set-pais" className={inputClass} value={cfg.codigo_pais} onChange={(e) => setForm({ ...cfg, codigo_pais: e.target.value })} inputMode="numeric" /></Field>
              <Field id="set-garantia" label="Políticas de garantía" className="span-two"><textarea id="set-garantia" className={textareaClass} rows={6} value={cfg.politicas_garantia} onChange={(e) => setForm({ ...cfg, politicas_garantia: e.target.value })} /></Field>
              <Field id="set-agradecimiento" label="Texto de agradecimiento"><input id="set-agradecimiento" className={inputClass} value={cfg.texto_agradecimiento} onChange={(e) => setForm({ ...cfg, texto_agradecimiento: e.target.value })} /></Field>
            </div>
          </Card>
          <Card title="Plantillas de WhatsApp" description="Variables: {cliente} {negocio} {equipo} {folio} {falla} {total} {anticipo} {saldo}.">
            <div className="form-grid">
              <Field id="set-tpl-recibido" label="Recibido"><textarea id="set-tpl-recibido" className={textareaClass} rows={2} value={cfg.plantilla_recibido} onChange={(e) => setForm({ ...cfg, plantilla_recibido: e.target.value })} /></Field>
              <Field id="set-tpl-listo" label="Listo para entregar"><textarea id="set-tpl-listo" className={textareaClass} rows={2} value={cfg.plantilla_listo} onChange={(e) => setForm({ ...cfg, plantilla_listo: e.target.value })} /></Field>
              <Field id="set-tpl-recordatorio" label="Recordatorio"><textarea id="set-tpl-recordatorio" className={textareaClass} rows={2} value={cfg.plantilla_recordatorio} onChange={(e) => setForm({ ...cfg, plantilla_recordatorio: e.target.value })} /></Field>
              <Field id="set-tpl-custom" label="Personalizado"><textarea id="set-tpl-custom" className={textareaClass} rows={2} value={cfg.plantilla_custom} onChange={(e) => setForm({ ...cfg, plantilla_custom: e.target.value })} /></Field>
            </div>
          </Card>
          <InlineError message={error} />
          <div className="button-row"><Button type="submit" variant="primary" icon={Save} loading={busy === 'save'}>Guardar configuración</Button></div>
        </form>
      ) : null}

      <Card title="Apariencia" description="Tema claro u oscuro. Se guarda en este teléfono.">
        <div className="button-row">
          <Button icon={Sun} disabled={theme === 'light'} onClick={() => void changeTheme('light')}>Tema claro</Button>
          <Button icon={Moon} disabled={theme === 'dark'} onClick={() => void changeTheme('dark')}>Tema oscuro</Button>
        </div>
      </Card>

      <Card title="Datos demo" description="Carga datos de prueba (órdenes, clientes, catálogo, servicios, inventario y notas) para revisar las funciones. Pide la clave maestra.">
        <div className="button-row"><Button variant="primary" icon={RefreshCw} onClick={() => setDemoOpen(true)}>Cargar datos demo</Button></div>
        <p className="muted-text">Después puedes borrar todo con el borrado total.</p>
      </Card>

      <Card title="Tu acceso en este teléfono" description="Cambia tu usuario y tu contraseña. La contraseña actual protege el cambio. Si desinstalas la app y la instalas de nuevo, el acceso inicial vuelve solo. No cambia el acceso inicial en instalaciones nuevas.">
        <p className="muted-text">Sesión actual: <strong>{session.user}</strong> ({session.role === 'admin' ? 'Administrador' : 'Usuario'})</p>
        <div className="button-row"><Button variant="primary" icon={UserPen} onClick={() => { setEditUserName(session.user); setEditCurPass(''); setEditNewPass(''); setEditUserOpen(true) }}>Cambiar mi usuario y contraseña</Button></div>
        <div className="mobile-list">
          {(usersRemote.data ?? []).map((u) => (
            <div key={u.username} className="mobile-row static-row">
              <span className="mobile-row-main"><strong>{u.username}</strong><small>{u.role === 'admin' ? 'Administrador' : 'Usuario'} · desde {u.createdAt}</small></span>
              {u.username.toLowerCase() === session.user.toLowerCase() ? <span className="badge badge-success">Tu acceso</span> : u.username.toLowerCase() !== 'nato' ? (
                <Button variant="danger" icon={Trash2} onClick={() => setDeleteUser(u.username)}>Borrar</Button>
              ) : <span className="badge badge-success">Acceso inicial</span>}
            </div>
          ))}
        </div>
      </Card>

      <Card title="Copia en Google Drive" description="Guarda una copia de todos los datos en tu cuenta de Google. La copia queda en una carpeta oculta de tu Drive. Nadie más la puede ver.">
        <p className="muted-text">
          {driveAccount.connected && driveAccount.email
            ? <>Cuenta vinculada: <strong>{driveAccount.email}</strong></>
            : 'Sin cuenta vinculada. Toca «Vincular mi cuenta de Google» para empezar.'}
        </p>
        <div className="button-row">
          {!driveAccount.connected ? (
            <Button variant="primary" icon={Link2} loading={busy === 'drive-connect'} onClick={() => void run('drive-connect', async () => {
              const account = await Drive.connect()
              setDriveAccount(account)
              notify(account.email ? `Cuenta vinculada: ${account.email}` : 'Cuenta de Google vinculada.')
              await loadDriveState()
            })}>Vincular mi cuenta de Google</Button>
          ) : (
            <Button variant="danger" icon={Link2Off} loading={busy === 'drive-disconnect'} onClick={() => void run('drive-disconnect', async () => {
              await Drive.disconnect()
              setDriveAccount({ email: '', connected: false })
              setDriveFrequency('off')
              notify('Cuenta de Google desvinculada en este teléfono.')
              await loadDriveState()
            })}>Desvincular cuenta</Button>
          )}
        </div>
        <div className="form-grid two-columns">
          <Field id="drive-frequency" label="Copia automática">
            <select id="drive-frequency" className={selectClass} value={driveFrequency} disabled={!driveAccount.connected} onChange={(e) => {
              const value = e.target.value as DriveFrequency
              setDriveFrequency(value)
              void run('drive-schedule', async () => {
                await mobileApi.saveDriveSchedule(value, driveTime)
                notify(value === 'off' ? 'Copia automática desactivada.' : 'Copia automática guardada.')
                await loadDriveState()
              })
            }}>
              <option value="off">Nunca</option>
              <option value="daily">Diaria</option>
              <option value="weekly">Semanal</option>
              <option value="monthly">Mensual</option>
            </select>
          </Field>
          <Field id="drive-time" label="Hora de la copia automática">
            <input id="drive-time" type="time" className={inputClass} value={driveTime} disabled={!driveAccount.connected || driveFrequency === 'off'} onChange={(e) => {
              setDriveTime(e.target.value || '02:00')
              void run('drive-schedule', async () => {
                await mobileApi.saveDriveSchedule(driveFrequency, e.target.value || '02:00')
                notify('Hora de la copia guardada.')
                await loadDriveState()
              })
            }} />
          </Field>
        </div>
        <p className="muted-text">
          {driveFrequency === 'off'
            ? 'La copia automática está desactivada. Solo se hará copia cuando toques «Hacer copia ahora».'
            : driveFrequency === 'daily' ? `El teléfono subirá una copia cada día a las ${driveTime} si hay datos nuevos y tiene internet.`
            : driveFrequency === 'weekly' ? `El teléfono subirá una copia cada semana a las ${driveTime} si hay datos nuevos y tiene internet.`
            : `El teléfono subirá una copia cada mes a las ${driveTime} si hay datos nuevos y tiene internet.`}
        </p>
        <div className="button-row">
          <Button variant="primary" icon={CloudUpload} loading={busy === 'drive-now'} disabled={!driveAccount.connected} onClick={() => void run('drive-now', async () => {
            const json = await mobileApi.backupJson()
            const res = await Drive.uploadNow({ json })
            notify(`Copia subida a Google Drive (${res.name}).`)
            await loadDriveState()
          })}>Hacer copia ahora</Button>
          <Button icon={HardDriveDownload} loading={busy === 'drive-restore'} disabled={!driveAccount.connected} onClick={() => setRestoreOpen(true)}>Restaurar última copia</Button>
        </div>
        {driveLastRun || driveLastResult ? (
          <p className="muted-text">
            {driveLastRun ? <>Última copia: <strong>{driveLastRun}</strong>. </> : null}
            {driveLastResult}
          </p>
        ) : null}
        <p className="muted-text">Si formateas el equipo o cambias de teléfono, instala ABCell, vincula la misma cuenta de Google y toca «Restaurar última copia». Los datos vuelven a este teléfono. Solo se guardan las 3 copias más nuevas.</p>
      </Card>

      <Card title="Respaldo y datos" description="Los datos viven solo en este teléfono (sin nube).">
        <div className="button-row">
          <Button icon={Download} loading={busy === 'backup'} onClick={() => void run('backup', async () => {
            const r = await mobileApi.createBackup()
            if (!r.ok) throw new Error(r.message)
            notify(`${r.message} ${r.data.at}`)
          })}>Crear respaldo (descargar JSON)</Button>
          <Button variant="danger" icon={RefreshCw} onClick={() => setResetOpen(true)}>Restablecer datos</Button>
        </div>
        <p className="muted-text"><Upload size={14} aria-hidden="true" /> Sin ADB, sin PC y sin nube: todo se guarda localmente en la app.</p>
      </Card>

      <Card title="Borrar todo" description="Borra de forma total todos los datos registrados del programa: órdenes, pagos, inventario, catálogo, servicios, ubicaciones, notas, clientes, configuración del negocio y usuarios creados. Solo queda el acceso inicial. Pide la clave maestra.">
        <div className="button-row"><Button variant="danger" icon={Trash2} onClick={() => setEraseOpen(true)}>Borrar todos los datos</Button></div>
      </Card>

      <ConfirmDialog
        open={editUserOpen} title="Cambiar mi usuario y contraseña" description="Escribe tu usuario nuevo. La contraseña nueva es opcional. Si la dejas vacía, solo cambia el nombre. Tu contraseña actual protege el cambio."
        confirmLabel="Guardar cambio" loading={busy === 'edituser'} error={error}
        onClose={() => setEditUserOpen(false)}
        onConfirm={() => void run('edituser', async () => {
          const r = await mobileApi.renameCurrentUser(editCurPass, editUserName, editNewPass || undefined)
          if (!r.ok) throw new Error(r.message)
          updateSession({ user: r.data.user, role: r.data.role })
          notify(r.message); setEditCurPass(''); setEditNewPass(''); setEditUserOpen(false); void usersRemote.reload()
        })}>
        <div className="form-grid">
          <Field id="edit-username" label="Usuario nuevo" required><input id="edit-username" className={inputClass} value={editUserName} onChange={(e) => setEditUserName(e.target.value)} autoComplete="username" /></Field>
          <Field id="edit-curpass" label="Contraseña actual" required><input id="edit-curpass" type="password" className={inputClass} value={editCurPass} onChange={(e) => setEditCurPass(e.target.value)} autoComplete="current-password" /></Field>
          <Field id="edit-newpass" label="Contraseña nueva (opcional)"><input id="edit-newpass" type="password" className={inputClass} value={editNewPass} onChange={(e) => setEditNewPass(e.target.value)} autoComplete="new-password" /></Field>
        </div>
        <p className="muted-text"><UsersRound size={14} aria-hidden="true" /> Este cambio solo afecta a esta instalación. Si desinstalas y vuelves a instalar, el acceso inicial regresa solo.</p>
      </ConfirmDialog>

      <ConfirmDialog
        open={deleteUser !== null} title="Borrar usuario" description={deleteUser ? `Se borrará el acceso de «${deleteUser}».` : ''}
        confirmLabel="Borrar usuario" danger requireCode loading={busy === 'deluser'} error={error}
        onClose={() => setDeleteUser(null)}
        onConfirm={(code) => void run('deluser', async () => {
          if (!deleteUser) return
          const r = await mobileApi.deleteUser(code, deleteUser)
          if (!r.ok) throw new Error(r.message)
          notify(r.message); setDeleteUser(null); void usersRemote.reload()
        })} />
      <ConfirmDialog
        open={resetOpen} title="Restablecer datos" description="Se borrarán órdenes, pagos, inventario, catálogo y usuarios creados. Quedará solo el acceso inicial."
        confirmLabel="Restablecer todo" danger requireCode confirmationText="BORRAR TODO" loading={busy === 'reset'} error={error}
        onClose={() => setResetOpen(false)}
        onConfirm={(code) => void run('reset', async () => {
          const r = await mobileApi.eraseAllData(code)
          if (!r.ok) throw new Error(r.message)
          notify(r.message); setResetOpen(false); refreshAll(); void configRemote.reload(); void usersRemote.reload()
        })} />
      <ConfirmDialog
        open={restoreOpen} title="Restaurar última copia" description="Se bajará la copia más nueva de tu Google Drive y reemplazará TODOS los datos actuales en este teléfono. Esta acción no se puede deshacer."
        confirmLabel="Restaurar ahora" danger requireCode loading={busy === 'drive-restore'} error={error}
        onClose={() => setRestoreOpen(false)}
        onConfirm={(code) => void run('drive-restore', async () => {
          if (!mobileApi.verifyMaster(code)) throw new Error('La clave maestra no es correcta.')
          const latest = await Drive.downloadLatest()
          const restored = await mobileApi.applyRestoredJson(latest.json)
          if (!restored.ok) throw new Error(restored.message)
          notify(`${restored.message} Copia del ${latest.modifiedTime} (${latest.fileName}).`)
          setRestoreOpen(false)
          refreshAll()
          void configRemote.reload()
          void usersRemote.reload()
          await loadDriveState()
        })} />

      <ConfirmDialog
        open={eraseOpen} title="Borrar todos los datos" description="Esta acción borra de forma total todos los datos registrados del programa. No se puede deshacer. Solo quedará el acceso inicial."
        confirmLabel="Borrar todo ahora" danger requireCode confirmationText="BORRAR TODO" loading={busy === 'erase'} error={error}
        onClose={() => setEraseOpen(false)}
        onConfirm={(code) => void run('erase', async () => {
          const r = await mobileApi.eraseAllData(code)
          if (!r.ok) throw new Error(r.message)
          notify(r.message); setEraseOpen(false); refreshAll(); void configRemote.reload(); void usersRemote.reload()
          sessionStorage.clear()
        })} />
      <ConfirmDialog
        open={demoOpen} title="Cargar datos demo" description="Se cargarán órdenes, clientes, catálogo, servicios, inventario y notas de prueba para revisar las funciones."
        confirmLabel="Cargar demo" requireCode loading={busy === 'demo'} error={error}
        onClose={() => setDemoOpen(false)}
        onConfirm={(code) => void run('demo', async () => {
          const r = await mobileApi.loadDemoData(code)
          if (!r.ok) throw new Error(r.message)
          notify(r.message); setDemoOpen(false); refreshAll(); void configRemote.reload(); void usersRemote.reload()
        })} />
    </div>
  )
}
