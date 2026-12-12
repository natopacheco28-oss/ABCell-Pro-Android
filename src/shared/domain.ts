export const ORDER_STATUSES = [
  'Recibido',
  'En diagnóstico',
  'Esperando refacción',
  'En reparación',
  'Listo para entregar',
  'Entregado',
  'Cancelado'
] as const

export const EQUIPMENT_CATEGORIES = [
  'Celulares',
  'Consolas',
  'Tablets',
  'Laptops',
  'Smartwatches',
  'Accesorios',
  'Otros'
] as const

export const SUBCATEGORIES_BY_CATEGORY = {
  Celulares: [
    'Samsung',
    'Apple (iPhone)',
    'Xiaomi / Redmi',
    'Motorola',
    'OPPO',
    'Vivo',
    'Realme',
    'Huawei',
    'ZTE',
    'Honor',
    'Otra marca'
  ],
  Consolas: [
    'PlayStation 5',
    'PlayStation 4',
    'PlayStation 3',
    'Xbox Series X|S',
    'Xbox One',
    'Xbox 360',
    'Nintendo Switch',
    'Nintendo Switch Lite',
    'Nintendo Switch OLED',
    'Otra consola'
  ],
  Tablets: [
    'Apple (iPad)',
    'Samsung Galaxy Tab',
    'Lenovo Tab',
    'Xiaomi Pad',
    'Huawei MatePad',
    'Amazon Fire',
    'Otra marca'
  ],
  Laptops: [
    'HP',
    'Lenovo',
    'Dell',
    'ASUS',
    'Acer',
    'Apple (MacBook)',
    'MSI',
    'Huawei MateBook',
    'Otra marca'
  ],
  Smartwatches: [
    'Apple Watch',
    'Samsung Galaxy Watch',
    'Xiaomi / Amazfit',
    'Huawei Watch',
    'Otra marca'
  ],
  Accesorios: [
    'Cargadores y cables',
    'Audífonos / TWS',
    'Bocinas / Powerbank',
    'Fundas y micas',
    'Controles',
    'Otro accesorio'
  ],
  Otros: ['Bocina portátil', 'TV / Monitor', 'Cámara / Drone', 'Otro equipo']
} as const satisfies Record<EquipmentCategory, readonly string[]>

export const PAYMENT_METHODS = ['Efectivo', 'Transferencia', 'Tarjeta', 'Depósito'] as const

export const INVENTORY_CATEGORIES = [
  'Refacciones',
  'Pantallas',
  'Baterías',
  'Centros de carga',
  'Accesorios',
  'Micas y Fundas',
  'Cables y Cargadores',
  'Consolas',
  'Consumibles',
  'Otros'
] as const

export const STOCK_FILTERS = ['Todos', 'Disponible', 'Stock bajo', 'Agotado'] as const
export const WHATSAPP_NOTIFICATION_TYPES = ['recibido', 'listo', 'recordatorio', 'custom'] as const
export const LEGACY_THEMES = [
  'Lima Pro',
  'Grafito Pro',
  'Midnight Slate',
  'Esmeralda Oscura',
  'Carbón',
  'Pizarra'
] as const
export const COLOR_MODES = ['claro', 'oscuro'] as const

// Aliases con los nombres del catálogo Python para facilitar la migración de la UI.
export const ESTATUS_ORDEN = ORDER_STATUSES
export const CATEGORIAS_EQUIPO = EQUIPMENT_CATEGORIES
export const SUBCATEGORIAS_POR_CATEGORIA = SUBCATEGORIES_BY_CATEGORY
export const METODOS_PAGO = PAYMENT_METHODS
export const CATEGORIAS_INVENTARIO = INVENTORY_CATEGORIES

export type OrderStatus = (typeof ORDER_STATUSES)[number]
export type EquipmentCategory = (typeof EQUIPMENT_CATEGORIES)[number]
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]
export type InventoryCategory = (typeof INVENTORY_CATEGORIES)[number]
export type StockFilter = (typeof STOCK_FILTERS)[number]
export type WhatsAppNotificationType = (typeof WHATSAPP_NOTIFICATION_TYPES)[number]
export type LegacyTheme = (typeof LEGACY_THEMES)[number]
export type ColorMode = (typeof COLOR_MODES)[number]
export type AppTheme = LegacyTheme | ColorMode | 'Claro' | 'Oscuro' | 'light' | 'dark'

/** Fechas locales persistidas por Python: YYYY-MM-DD HH:mm:ss. */
export type LocalDateTime = string

export interface Order {
  folio: number
  cliente_nombre: string
  cliente_tel: string
  categoria: string
  marca: string
  modelo: string
  color: string
  imei: string
  pin_pass: string
  patron: string
  estado_fisico: string
  falla: string
  servicio_nombre: string
  ubicacion: string
  estatus: string
  costo_repuesto: number
  costo_total: number
  anticipo: number
  saldo: number
  metodo_pago: string
  notas_internas: string
  fecha_ingreso: LocalDateTime
  fecha_actualizacion: LocalDateTime
  /** Calculado al consultar una orden individual; no es una columna SQL. */
  dias_espera: number
}

export interface Payment {
  id: number
  folio: number
  monto: number
  metodo_pago: string
  fecha: LocalDateTime
  /** Presentes en el historial financiero con JOIN a oórdenes. */
  cliente_nombre: string
  equipo: string
}

export interface PaymentFilters {
  desde: string
  hasta: string
  metodo_pago: string
  busqueda: string
}

export interface ClientKey {
  nombre: string
  telefono: string
}

export interface InventoryItem {
  id: number
  codigo: string
  nombre: string
  categoria: string
  marca_modelo: string
  stock: number
  stock_minimo: number
  costo_compra: number
  precio_venta: number
  ubicacion: string
  notas: string
  fecha_actualizacion: LocalDateTime
}

export interface ServiceCatalogItem {
  id: number
  categoria: string
  marca: string
  modelo: string
  nombre: string
  precio: number
  activo: number
}

export interface LocationItem {
  id: number
  nombre: string
  tipo: string
  descripcion: string
  activo: number
}

export interface WhatsAppNotification {
  id: number
  folio: number
  cliente_nombre: string
  telefono: string
  tipo: string
  mensaje: string
  estado: string
  /** Formato heredado del centro WhatsApp: DD/MM/YYYY HH:mm. */
  fecha: string
}

export interface ClientSummary {
  id: number
  nombre: string
  telefono: string
  total_oórdenes: number
  total_facturado: number
  saldo_pendiente: number
}

export interface CreateOrderDTO {
  cliente_nombre: string
  cliente_tel: string
  marca: string
  modelo: string
  falla: string
  categoria: string
  color: string
  imei: string
  pin_pass: string
  patron: string
  estado_fisico: string
  servicio_nombre: string
  ubicacion: string
  costo_repuesto: number
  costo_total: number
  anticipo: number
  metodo_pago: string
  notas_internas: string
}

export interface UpdateOrderDTO {
  cliente_nombre: string
  cliente_tel: string
  categoria: string
  marca: string
  modelo: string
  color: string
  imei: string
  pin_pass: string
  patron: string
  estado_fisico: string
  falla: string
  servicio_nombre: string
  ubicacion: string
  estatus: string
  costo_repuesto: number
  costo_total: number
  notas_internas: string
}

export interface UpdateOrderDetailDTO {
  estatus: string
  ubicacion: string
  notas_internas: string
  liquidar_al_entregar: boolean
  metodo_pago_entrega: string
}

export interface OrderFilters {
  busqueda: string
  estatus: string
  categoria: string
}

export interface InventoryFilters {
  busqueda: string
  categoria: string
  filtro_stock: StockFilter | string
}

export interface ServiceCatalogDTO {
  nombre: string
  categoria: string
  marca: string
  modelo: string
  precio: number
  activo: boolean | number
}

export interface UpdateServiceCatalogDTO {
  nombre: string
  categoria: string
  marca: string
  modelo: string
  precio: number
  activo: boolean | number
}

export interface LocationDTO {
  nombre: string
  tipo: string
  descripcion: string
}

export interface InventoryItemDTO {
  nombre: string
  codigo: string
  categoria: string
  marca_modelo: string
  stock: number
  stock_minimo: number
  costo_compra: number
  precio_venta: number
  ubicacion: string
  notas: string
}

export type UpdateInventoryItemDTO = Partial<InventoryItemDTO>

export interface CreateNotificationDTO {
  folio: number
  cliente_nombre: string
  telefono: string
  tipo: string
  mensaje: string
  estado: string
}

export interface DashboardMetrics {
  activas: number
  por_entregar: number
  guardados_7: number
  anticipos_totales: number
  saldos_pendientes: number
  lista_por_entregar: Order[]
  actividad_reciente: Order[]
}

export interface InventorySummary {
  total_productos: number
  total_unidades: number
  stock_bajo: number
  agotados: number
  valor_costo: number
  valor_venta: number
  ganancia_potencial: number
}

export interface FinancialCategoryReport {
  oórdenes: number
  facturado: number
  costo_rep: number
  ganancia: number
}

export interface FinancialReport {
  ingresos_diarios: number
  ingresos_mensuales: number
  saldos_pendientes: number
  ganancia_neta_mes: number
  por_categoria: Record<string, FinancialCategoryReport>
}

export interface IdentityConfig {
  nombre_establecimiento: string
  linea_1_ticket: string
  linea_2_ticket: string
  logo_personalizado: string
  [key: string]: unknown
}

export interface ContactConfig {
  telefono: string
  direccion: string
  [key: string]: unknown
}

export interface RegionalConfig {
  simbolo_moneda: string
  formato_fecha: string
  formato_hora: string
  [key: string]: unknown
}

export interface NotesConfig {
  nombre_comercial: string
  direccion: string
  telefono: string
  datos_contacto_extra: string
  encabezado_extra: string
  politicas_garantia: string
  texto_agradecimiento: string
  pie_pagina_extra: string
  ancho_ticket_chars: number
  ancho_px: number
  tam_logo_px: number
  mostrar_logo: boolean
  cortar_papel: boolean
  [key: string]: unknown
}

export interface WhatsAppConfig {
  codigo_pais: string
  plantilla_recibido: string
  plantilla_listo: string
  plantilla_recordatorio: string
  plantilla_custom: string
  [key: string]: unknown
}

export interface AppearanceConfig {
  tema: string
  [key: string]: unknown
}

export interface SecurityConfig {
  salt: string
  hash: string
  [key: string]: unknown
}


export interface AppConfig {
  identidad: IdentityConfig
  contacto: ContactConfig
  regional: RegionalConfig
  notas: NotesConfig
  whatsapp: WhatsAppConfig
  apariencia: AppearanceConfig
  seguridad: SecurityConfig
  [key: string]: unknown
}

export type AppConfigPatch = {
  [K in keyof AppConfig]: AppConfig[K] extends Record<string, unknown> ? Partial<AppConfig[K]> : AppConfig[K]
}

export interface WorkshopConfigDTO {
  nombre: string
  telefono: string
  direccion: string
  logo: string
  garantia: string
}

export const WORKSHOP_TABLES = [
  'oórdenes',
  'pagos_orden',
  'servicios_catalogo',
  'ubicaciones',
  'notificaciones_wa',
  'inventario'
] as const

export type WorkshopTable = (typeof WORKSHOP_TABLES)[number]
export type DatabaseCounts = Record<WorkshopTable, number>

export interface DatabaseValidation {
  integrity: string
  counts: DatabaseCounts
  tables: string[]
  foreignKeyIssues: number
}

export interface ImportDatabaseOptions {
  sourcePath: string
  destinationPath: string
  /** Por defecto nunca se reemplaza una BD Electron ya existente. */
  overwrite: boolean
}

export interface ImportDatabaseReport {
  sourcePath: string
  destinationPath: string
  sourceReadonly: true
  integrity: 'ok'
  sourceCounts: DatabaseCounts
  copiedCounts: DatabaseCounts
  finalCounts: DatabaseCounts
  foreignKeyIssues: number
  importedAt: string
  previousBackupPath: string
}

export interface LicenseData {
  hwid: string
  username: string
  pass_hash: string
  is_master: boolean
  activated_at: string
  moved_from: string
  business_set_at: string
  [key: string]: unknown
}

export interface LicenseState {
  username: string
  is_master: boolean
}

export interface LoginResult {
  ok: boolean
  is_master: boolean
  message: string
}

export interface CredentialUpdateResult {
  ok: boolean
  message: string
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** Evita el desfase UTC de Date#toISOString y conserva el formato de Python. */
export function formatLocalDateTime(date = new Date(), separator = ' '): string {
  const day = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return `${day}${separator}${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
}

export function formatLocalDate(date = new Date()): string {
  return formatLocalDateTime(date).slice(0, 10)
}

export function formatNotificationDate(date = new Date()): string {
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()} ${pad(date.getHours())}:${pad(date.getMinutes())}`
}

/** Parsea fechas locales de SQLite sin interpretarlas como UTC. */
export function parseLocalDateTime(value: unknown): Date | null {
  if (typeof value !== 'string') return null
  const match = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(::(\d{2}))/.exec(value.trim())
  if (!match) return null
  const [, year, month, day, hour, minute, second] = match
  if (!year || !month || !day || !hour || !minute) return null
  const parsed = new Date(
    Number(year),
    Number(month) - 1,
    Number(day),
    Number(hour),
    Number(minute),
    Number(second ?? 0)
  )
  return Number.isNaN(parsed.getTime()) ? null : parsed
}
