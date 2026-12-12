import { Bluetooth, BluetoothOff, Printer, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import type { ImpresoraBluetooth } from '../shared/api'
import { useWorkspace } from '../context/WorkspaceContext'
import { Button } from '../components/ui/Button'
import { Field, selectClass } from '../components/ui/Field'
import { EmptyState, InlineError } from '../components/ui/Feedback'
import { Card, PageHeader } from '../components/ui/Page'
import { connectPrinter, disconnectPrinter, onPrinterState, printerAvailable, scanPrinters } from '../mobile/printerBridge'

type Width = 58 | 80

export function PrintersScreen() {
  const { notify } = useWorkspace()
  const [devices, setDevices] = useState<ImpresoraBluetooth[]>([])
  const [connected, setConnected] = useState<ImpresoraBluetooth | null>(null)
  const [ancho, setAncho] = useState<Width>(80)
  const [scanning, setScanning] = useState(false)
  const [busyAddr, setBusyAddr] = useState('')
  const [error, setError] = useState('')
  const available = printerAvailable()

  useEffect(() => {
    let alive = true
    onPrinterState((p) => {
      if (!alive) return
      if (!p.connected) setConnected(null)
    }).catch(() => undefined)
    return () => { alive = false }
  }, [])

  const scan = async () => {
    setScanning(true); setError('')
    try {
      const list = await scanPrinters()
      setDevices(list)
      if (!list.length) setError('No se encontraron impresoras Bluetooth cercanas. Enciende la impresora y vuelve a buscar.')
      else notify(`Se encontraron ${list.length} impresora(s).`) 
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setScanning(false) }
  }

  const connect = async (d: ImpresoraBluetooth) => {
    setBusyAddr(d.address); setError('')
    try {
      const c = await connectPrinter(d.address, ancho)
      setConnected(c)
      notify(`Impresora ${c.name || 'Bluetooth'} conectada (${ancho} mm). Ya puedes imprimir tickets y notas.`)
    } catch (e) { setError(e instanceof Error ? e.message : String(e)) } finally { setBusyAddr('') }
  }

  const disconnect = async () => {
    setError('')
    try { await disconnectPrinter(); setConnected(null); notify('Impresora desconectada.') }
    catch (e) { setError(e instanceof Error ? e.message : String(e)) }
  }

  return (
    <div className="page">
      <PageHeader eyebrow="Taller" title="Impresoras Bluetooth" description="Impresoras térmicas de 58 mm y 80 mm por Bluetooth." />
      {!available ? (
        <Card title="Bluetooth no disponible" description="El soporte Bluetooth está en la app Android. En esta vista web solo puedes usar compartir o la vista de impresión.">
          <p className="muted-text">Abre la app instalada en el teléfono y entra a Impresoras para buscar y conectar tu impresora.</p>
        </Card>
      ) : null}

      <Card title="Conexión" description={connected ? `Conectada: ${connected.name} (${connected.ancho} mm)` : 'Sin impresora conectada.'}>
        <div className="form-grid">
          <Field id="printer-width" label="Ancho del papel de tu impresora">
            <select id="printer-width" className={selectClass} value={ancho} onChange={(e) => setAncho(Number(e.target.value) as Width)}>
              <option value={58}>58 mm</option>
              <option value={80}>80 mm</option>
            </select>
          </Field>
        </div>
        <div className="button-row">
          <Button variant="primary" icon={Search} loading={scanning} onClick={() => void scan()}>Buscar impresoras</Button>
          {connected ? <Button variant="danger" icon={BluetoothOff} onClick={() => void disconnect()}>Desconectar</Button> : null}
        </div>
        <InlineError message={error} />
      </Card>

      <Card title="Impresoras cercanas" description="Toca Conectar en la impresora que usarás.">
        {devices.length === 0 ? <EmptyState title="Sin impresoras" description="Pulsa «Buscar impresoras» con la impresora encendida y cerca del teléfono." /> : (
          <div className="mobile-list">
            {devices.map((d) => (
              <article key={d.address} className="mobile-card-row">
                <div className="mobile-row-main">
                  <strong><Printer size={15} aria-hidden="true" /> {d.name || 'Impresora Bluetooth'}</strong>
                  <small>{d.address} · {d.ancho} mm {d.conectado ? '· Conectada' : ''}</small>
                </div>
                <Button variant="primary" icon={Bluetooth} loading={busyAddr === d.address} disabled={connected?.address === d.address} onClick={() => void connect(d)}>
                  {connected?.address === d.address ? 'Conectada' : 'Conectar'}
                </Button>
              </article>
            ))}
          </div>
        )}
      </Card>
    </div>
  )
}
