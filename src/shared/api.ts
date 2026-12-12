/** Tipos compartidos de ABCell Movil. Sin Electron, sin IPC, sin ADB. */
export type ThemeName = 'dark' | 'light'
export type OrderStatus =
  | 'Recibido' | 'En diagnóstico' | 'Esperando refacción' | 'En reparación'
  | 'Listo para entregar' | 'Entregado' | 'Cancelado'
export type PaymentMethod = 'Efectivo' | 'Transferencia' | 'Tarjeta' | 'Depósito'
export type WhatsAppTemplate = 'recibido' | 'listo' | 'recordatorio' | 'custom'
export type ActionResult<T = undefined> =
  | { ok: true; message: string; data: T }
  | { ok: false; message: string; data: never }

export interface Session { user: string; role: 'admin' | 'user' }
export interface AppBootstrap { session: Session | null; theme: ThemeName }
export interface LoginInput { username: string; password: string }
export interface Orden {
  folio: number; cliente_nombre: string; cliente_tel: string; categoria: string
  marca: string; modelo: string; color: string; imei: string; pin_pass: string
  patron: string; estado_fisico: string; falla: string; servicio_nombre: string
  ubicacion: string; estatus: OrderStatus; costo_repuesto: number; costo_total: number
  anticipo: number; saldo: number; metodo_pago: PaymentMethod | string
  notas_internas: string; fecha_ingreso: string; fecha_actualizacion: string; dias_espera: number
}
export interface NuevaOrden {
  cliente_nombre: string; cliente_tel: string; marca: string; modelo: string; falla: string
  categoria: string; color: string; imei: string; pin_pass: string; patron: string
  estado_fisico: string; servicio_nombre: string; ubicacion: string
  costo_repuesto: number; costo_total: number; anticipo: number; metodo_pago: string; notas_internas: string
}
export interface ActualizacionOrden extends Omit<NuevaOrden, 'anticipo'> { estatus: OrderStatus }
export interface FiltrosOrden { busqueda: string; estatus: string; categoria: string }
export interface EstadoUbicacionInput { folio: number; estatus: OrderStatus; ubicacion: string; liquidar_al_entregar: boolean; metodo_pago_entrega: string }
export interface PagoOrden { id: number; folio: number; monto: number; metodo_pago: string; fecha: string; cliente_nombre: string; equipo: string }
export interface NuevoPago { folio: number; monto: number; metodo_pago: string }
export interface MetricasDashboard { activas: number; por_entregar: number; guardados_7: number; anticipos_totales: number; saldos_pendientes: number; lista_por_entregar: Orden[]; actividad_reciente: Orden[] }
export interface ClienteResumen { id: string; nombre: string; telefono: string; total_ordenes: number; total_facturado: number; saldo_pendiente: number }
export interface ClienteClave { nombre: string; telefono: string }
export interface ServicioCatalogo { id: number; categoria: string; marca: string; modelo: string; nombre: string; precio: number; activo: boolean }
export type ServicioInput = Omit<ServicioCatalogo, 'id'>
export interface Ubicacion { id: number; nombre: string; tipo: string; descripcion: string; activo: boolean }
export type UbicacionInput = Omit<Ubicacion, 'id' | 'activo'>
export interface ProductoInventario { id: number; codigo: string; nombre: string; categoria: string; marca_modelo: string; stock: number; stock_minimo: number; costo_compra: number; precio_venta: number; ubicacion: string; notas: string; fecha_actualizacion: string }
export type ProductoInventarioInput = Omit<ProductoInventario, 'id' | 'fecha_actualizacion'>
export interface FiltrosInventario { busqueda: string; categoria: string }
export interface ResumenInventario { total_productos: number; unidades_totales: number; valor_inventario: number; stock_bajo: number; agotados: number }
export interface ReporteCategoria { categoria: string; ordenes: number; facturado: number; costo_rep: number; ganancia: number }
export interface ReporteFinanciero { ingresos_diarios: number; ingresos_mensuales: number; saldos_pendientes: number; ganancia_neta_mes: number; por_categoria: ReporteCategoria[] }
export interface FiltrosPagos { desde: string; hasta: string; metodo_pago: string; busqueda: string }
export type SectionId = 'dashboard' | 'orders' | 'new-order' | 'more' | 'inventory' | 'catalog' | 'services' | 'clients' | 'notes' | 'cash' | 'printers' | 'settings'

export interface Nota {
  id: number
  titulo: string
  cuerpo: string
  fecha: string
  actualizacion: string
}
export type NotaInput = Omit<Nota, 'id' | 'fecha' | 'actualizacion'>

export interface ImpresoraBluetooth {
  address: string
  name: string
  ancho: 58 | 80
  conectado: boolean
}
export type PrintResult = ActionResult<{ metodo: 'bluetooth' | 'compartir' | 'vista' }>

export interface PrintTicketInput {
  folio: number
  negocio: string
  direccion: string
  telefono: string
  cliente: string
  clienteTel: string
  equipo: string
  falla: string
  servicio: string
  imei: string
  estadoFisico: string
  pin: string
  patron: string
  total: number
  anticipo: number
  saldo: number
  metodoPago: string
  estatus: string
  notas: string
  garantias: string
  agradecimiento: string
  simbolo: string
  fecha: string
  ticketText: string
}

export interface ConfiguracionTaller {
  nombre_establecimiento: string; telefono: string; direccion: string; logo_path: string; logo_data_url: string
  politicas_garantia: string; texto_agradecimiento: string; simbolo_moneda: string; codigo_pais: string
  plantilla_recibido: string; plantilla_listo: string; plantilla_recordatorio: string; plantilla_custom: string
  theme: ThemeName
}
export type ConfiguracionTallerInput = Omit<ConfiguracionTaller, 'logo_data_url'>
export interface BackupResult { path: string; at: string }
export type DriveFrequency = 'off' | 'daily' | 'weekly' | 'monthly'
export interface DriveScheduleState { frequency: DriveFrequency; time: string; lastRun: string; lastResult: string }
export interface WhatsAppResult { url: string; message: string; imageCopied: boolean }

export function expectOk<T>(result: ActionResult<T>): T {
  if (!result.ok) throw new Error(result.message)
  return result.data
}
export function errorMessage(error: unknown): string {
  if (error instanceof Error) return error.message
  return String(error || 'Ocurrió un error inesperado.')
}
