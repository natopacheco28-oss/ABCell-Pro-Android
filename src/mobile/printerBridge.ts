import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'
import type { ImpresoraBluetooth, PrintTicketInput, PrintResult, ActionResult } from '../shared/api'

interface PrinterPlugin {
  scan(): Promise<{ devices: ImpresoraBluetooth[] }>
  connect(input: { address: string; ancho: 58 | 80 }): Promise<ImpresoraBluetooth>
  disconnect(): Promise<ActionResult>
  exitApp(): Promise<void>
  print(input: { texto: string; ancho: 58 | 80; logoDataUrl?: string | undefined }): Promise<PrintResult>
  printTicket(input: { ticket: PrintTicketInput; ancho: 58 | 80; logoDataUrl?: string | undefined }): Promise<PrintResult>
  printNote(input: { title: string; body: string; ancho: 58 | 80; logoDataUrl?: string | undefined }): Promise<PrintResult>
  addListener(event: 'printerStateChanged', callback: (payload: { connected: boolean; address?: string; name?: string }) => void): Promise<PluginListenerHandle>
}

const fallback = {
  async scan() { return [] as ImpresoraBluetooth[] },
  async connect() { throw new Error('Bluetooth no disponible en este dispositivo.') },
  async disconnect() { return { ok: true, message: 'Sin conexión Bluetooth.', data: undefined } as ActionResult },
  async exitApp() { /* sin plugin nativo en web */ },
  async print(input: { texto: string; ancho: 58 | 80; logoDataUrl?: string }) {
    shareText(input.texto)
    return { ok: true, message: 'Se abrió el menú para enviar el ticket.', data: { metodo: 'compartir' as const } } as PrintResult
  },
  async printTicket(input: { ticket: PrintTicketInput; ancho: 58 | 80; logoDataUrl?: string }) {
    shareText(input.ticket.ticketText)
    return { ok: true, message: 'Se abrió el menú para enviar el ticket.', data: { metodo: 'compartir' as const } } as PrintResult
  },
  async printNote(input: { title: string; body: string; ancho: 58 | 80; logoDataUrl?: string }) {
    shareText(`${input.title}\n\n${input.body}`)
    return { ok: true, message: 'Se abrió el menú para enviar la nota.', data: { metodo: 'compartir' as const } } as PrintResult
  },
  async addListener() { return { remove: async () => undefined } as PluginListenerHandle },
}

export const Printer = registerPlugin<PrinterPlugin>('Printer', {
  web: () => fallback,
})

export function printerAvailable(): boolean {
  try { return Boolean((window as unknown as { Capacitor?: { Plugins?: { Printer?: unknown } } }).Capacitor?.Plugins?.Printer) } catch { return false }
}

export async function scanPrinters(): Promise<ImpresoraBluetooth[]> {
  try {
    const r = await withTimeout(Printer.scan(), 20000, { devices: [] as ImpresoraBluetooth[] })
    return r.devices ?? []
  } catch { return [] }
}
export async function connectPrinter(address: string, ancho: 58 | 80): Promise<ImpresoraBluetooth> {
  return withTimeoutReject(
    Printer.connect({ address, ancho }),
    25000,
    'Se agotó el tiempo de conexión. Acerca la impresora al teléfono e inténtalo de nuevo.',
  )
}
export async function disconnectPrinter(): Promise<void> {
  try { await withTimeout(Printer.disconnect(), 8000, { ok: true, message: '', data: undefined } as ActionResult) } catch { /* noop */ }
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallbackValue: T): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((resolve) => { setTimeout(() => resolve(fallbackValue), ms) }),
  ])
}
function withTimeoutReject<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_resolve, reject) => { setTimeout(() => reject(new Error(message)), ms) }),
  ])
}

export async function printText(texto: string, ancho: 58 | 80, logoDataUrl?: string): Promise<PrintResult> {
  return withTimeoutReject(Printer.print({ texto, ancho, logoDataUrl }), 30000, 'Se agotó el tiempo de impresión. Revisa que la impresora esté encendida y cerca del teléfono.')
}
export async function printTicket(ticket: PrintTicketInput, ancho: 58 | 80, logoDataUrl?: string): Promise<PrintResult> {
  return withTimeoutReject(Printer.printTicket({ ticket, ancho, logoDataUrl }), 30000, 'Se agotó el tiempo de impresión. Revisa que la impresora esté encendida y cerca del teléfono.')
}
export async function printNote(title: string, body: string, ancho: 58 | 80, logoDataUrl?: string): Promise<PrintResult> {
  return withTimeoutReject(Printer.printNote({ title, body, ancho, logoDataUrl }), 30000, 'Se agotó el tiempo de impresión. Revisa que la impresora esté encendida y cerca del teléfono.')
}
export function onPrinterState(cb: (p: { connected: boolean; address?: string; name?: string }) => void): Promise<PluginListenerHandle> {
  return Printer.addListener('printerStateChanged', cb)
}

export async function exitApp(): Promise<boolean> {
  try { await withTimeout(Printer.exitApp(), 2000, undefined); return true } catch { return false }
}

export function shareText(text: string): void {
  try {
    const nav = navigator as Navigator & { share?: (d: { title?: string; text: string }) => Promise<void> }
    if (nav.share) { void nav.share({ text }).catch(() => undefined); return }
  } catch { /* noop */ }
  try { void navigator.clipboard?.writeText(text) } catch { /* noop */ }
}

export function printWindow(html: string, titulo = 'ABCell Móvil'): boolean {
  try {
    const w = window.open('', '_blank')
    if (!w) return false
    w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${titulo}</title><style>body{font-family:Inter,system-ui,sans-serif;padding:16px;color:#111}pre{white-space:pre-wrap;font-family:ui-monospace,monospace}</style></head><body>${html}</body></html>`)
    w.document.close()
    w.focus()
    setTimeout(() => { try { w.print() } catch { /* noop */ } }, 250)
    return true
  } catch { return false }
}
