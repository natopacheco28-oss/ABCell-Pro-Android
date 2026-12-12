import type { ConfiguracionTaller, Nota, Orden, PrintTicketInput } from '../shared/api'
import { folio as folioFmt } from '../lib/format'
import { printNote, printTicket, printWindow, shareText } from './printerBridge'

function esc(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}
function money(n: number, sym: string): string { return `${sym}${n.toFixed(2)}` }

export function buildTicket(order: Orden, cfg: ConfiguracionTaller): PrintTicketInput {
  const ticketText = `${cfg.nombre_establecimiento}
${cfg.direccion ? cfg.direccion + '\n' : ''}${cfg.telefono ? 'Tel: ' + cfg.telefono + '\n' : ''}Ticket ${folioFmt(order.folio)}
Cliente: ${order.cliente_nombre}${order.cliente_tel ? ' (' + order.cliente_tel + ')' : ''}
Equipo: ${order.marca} ${order.modelo}${order.color ? ' · ' + order.color : ''}
${order.imei ? 'IMEI: ' + order.imei + '\n' : ''}Falla: ${order.falla}
${order.servicio_nombre ? 'Servicio: ' + order.servicio_nombre + '\n' : ''}${order.estado_fisico ? 'Estado: ' + order.estado_fisico + '\n' : ''}${order.pin_pass ? 'PIN: ' + order.pin_pass + '\n' : ''}${order.patron && order.patron !== 'Sin patrón' ? 'Patrón: ' + order.patron + '\n' : ''}Total: ${money(order.costo_total, cfg.simbolo_moneda)}  Anticipo: ${money(order.anticipo, cfg.simbolo_moneda)}  Saldo: ${money(order.saldo, cfg.simbolo_moneda)}
Estatus: ${order.estatus}
${order.notas_internas ? 'Notas: ' + order.notas_internas + '\n' : ''}${cfg.politicas_garantia ? cfg.politicas_garantia + '\n' : ''}${cfg.texto_agradecimiento || ''}`.trim()
  return {
    folio: order.folio, negocio: cfg.nombre_establecimiento, direccion: cfg.direccion, telefono: cfg.telefono,
    cliente: order.cliente_nombre, clienteTel: order.cliente_tel, equipo: `${order.marca} ${order.modelo}`.trim(),
    falla: order.falla, servicio: order.servicio_nombre, imei: order.imei, estadoFisico: order.estado_fisico,
    pin: order.pin_pass, patron: order.patron, total: order.costo_total, anticipo: order.anticipo,
    saldo: order.saldo, metodoPago: String(order.metodo_pago), estatus: order.estatus,
    notas: order.notas_internas, garantias: cfg.politicas_garantia, agradecimiento: cfg.texto_agradecimiento,
    simbolo: cfg.simbolo_moneda, fecha: order.fecha_ingreso, ticketText,
  }
}

export function noteText(note: Nota, cfg: ConfiguracionTaller): string {
  return `${cfg.nombre_establecimiento}\n${note.titulo}\n\n${note.cuerpo}\n\n${note.fecha}`.trim()
}

export async function printOrder(order: Orden, cfg: ConfiguracionTaller, ancho: 58 | 80): Promise<string> {
  const ticket = buildTicket(order, cfg)
  const r = await printTicket(ticket, ancho, cfg.logo_data_url || undefined)
  if (!r.ok) throw new Error(r.message)
  return r.data.metodo === 'bluetooth' ? 'Ticket enviado a la impresora Bluetooth.' : 'Se abrió el menú para enviar el ticket.'
}

export async function printNoteAction(note: Nota, cfg: ConfiguracionTaller, ancho: 58 | 80): Promise<string> {
  const r = await printNote(note.titulo, note.cuerpo, ancho, cfg.logo_data_url || undefined)
  if (!r.ok) throw new Error(r.message)
  return r.data.metodo === 'bluetooth' ? 'Nota enviada a la impresora Bluetooth.' : 'Se abrió el menú para enviar la nota.'
}

export function printOrderViaWindow(order: Orden, cfg: ConfiguracionTaller): boolean {
  const t = buildTicket(order, cfg)
  const logo = cfg.logo_data_url ? `<img src="${esc(cfg.logo_data_url)}" alt="" style="max-width:160px" />` : ''
  return printWindow(`${logo}<h2>${esc(t.negocio)}</h2><p>${esc(t.direccion)}<br/>${esc(t.telefono)}</p><pre>${esc(t.ticketText)}</pre>`, `Ticket ${folioFmt(order.folio)}`)
}

export function printNoteViaWindow(note: Nota, cfg: ConfiguracionTaller): boolean {
  const logo = cfg.logo_data_url ? `<img src="${esc(cfg.logo_data_url)}" alt="" style="max-width:160px" />` : ''
  return printWindow(`${logo}<h2>${esc(note.titulo)}</h2><pre>${esc(note.cuerpo)}</pre><p>${esc(note.fecha)}</p>`, note.titulo)
}

export { shareText }
