import type {
  ActualizacionOrden, ClienteClave, ClienteResumen, ConfiguracionTaller, ConfiguracionTallerInput,
  EstadoUbicacionInput, FiltrosInventario, FiltrosOrden, FiltrosPagos, MetricasDashboard,
  NuevaOrden, NuevoPago, PagoOrden, ProductoInventario, ProductoInventarioInput, ReporteFinanciero, ReporteCategoria,
  ResumenInventario, ServicioCatalogo, ServicioInput, Ubicacion, UbicacionInput, Orden, ActionResult, BackupResult,
  Nota, NotaInput,
} from '../shared/api'
import type { MobileState } from './types'
import { DEFAULT_PASSWORD, DEFAULT_USERNAME, MASTER_CODE, hashSecret, isMaster, normalizeUser } from './security'

const KEY = 'abcell_movil_v1'
const SESSION_KEY = 'abcell_movil_session'
const ok = <T>(data: T, message = 'Listo.'): ActionResult<T> => ({ ok: true, message, data })
const fail = (message: string): ActionResult<never> => ({ ok: false, message, data: undefined as never })

function nowStr(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`
}
function daysBetween(from: Date, value: string): number {
  const t = new Date(value.replace(' ', 'T')).getTime()
  if (Number.isNaN(t)) return 0
  return Math.floor((from.getTime() - t) / 86400000)
}
function money(v: number): number {
  const n = Number(v)
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0
}
function clean(v: unknown): string {
  return String(v ?? '').trim()
}

export const DEFAULT_WARRANTY = [
  'Garantia unicamente en piezas calidad original',
  'No aplica garantia en equipos mojados o golpeados',
  'La garantia corre desde el dia siguiente de haber sido notificado',
  'Garantia de 15 dias en piezas calidad original',
  'Garantia valida unicamente presentando nota fisica o digital.',
  'Pasando 30 dias no nos hacemos responsables de equipos olvidados.',
].join('\n')

function defaultConfig(): ConfiguracionTaller {
  return {
    nombre_establecimiento: 'ABCell Pro', telefono: '', direccion: '', logo_path: '', logo_data_url: '',
    politicas_garantia: DEFAULT_WARRANTY, texto_agradecimiento: 'Gracias por su confianza.', simbolo_moneda: '$', codigo_pais: '52',
    plantilla_recibido: 'Hola {cliente}, en {negocio} recibimos tu {equipo} (Folio {folio}) por: {falla}. Total: {total}, Anticipo: {anticipo}, Saldo: {saldo}.',
    plantilla_listo: 'Hola {cliente}, tu {equipo} (Folio {folio}) ya esta listo para entrega. Saldo pendiente: {saldo}.',
    plantilla_recordatorio: 'Hola {cliente}, te recordamos que tu {equipo} (Folio {folio}) esta listo en {negocio}. Saldo pendiente: {saldo}.',
    plantilla_custom: 'Hola {cliente}, {negocio} te informa sobre tu orden {folio}.',
    theme: 'dark',
  }
}

async function blankState(): Promise<MobileState> {
  return {
    orders: [], payments: [], inventory: [], services: [], locations: [], notes: [],
    config: defaultConfig(),
    users: [{ username: DEFAULT_USERNAME, passwordHash: await hashSecret(DEFAULT_PASSWORD), role: 'admin', createdAt: nowStr() }],
    nextFolio: 1, nextPaymentId: 1, nextInventoryId: 1, nextServiceId: 1, nextNoteId: 1, nextLocationId: 1,
    demoLoaded: false,
  }
}

let cache: MobileState | null = null
async function load(): Promise<MobileState> {
  if (cache) return cache
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as MobileState
      if (parsed && Array.isArray(parsed.orders) && Array.isArray(parsed.users)) {
        cache = { ...parsed, config: { ...defaultConfig(), ...parsed.config } }
        if (!cache.config.politicas_garantia.trim() || cache.config.politicas_garantia.includes('Garantía demo')) cache.config.politicas_garantia = DEFAULT_WARRANTY
        // Migraciones de versiones anteriores: notas y datos demo.
        if (!Array.isArray(cache.notes)) cache.notes = []
        if (typeof cache.nextNoteId !== 'number') cache.nextNoteId = cache.notes.reduce((m, n) => Math.max(m, n.id), 0) + 1
        if (typeof cache.demoLoaded !== 'boolean') cache.demoLoaded = false
        // Asegura el usuario por defecto si una versión anterior no lo tenía.
        if (!cache.users.some((u) => normalizeUser(u.username) === DEFAULT_USERNAME)) {
          cache.users.unshift({ username: DEFAULT_USERNAME, passwordHash: await hashSecret(DEFAULT_PASSWORD), role: 'admin', createdAt: nowStr() })
          await save()
        }
        return cache
      }
    }
  } catch { /* almacenamiento no disponible */ }
  cache = await blankState()
  await save()
  return cache
}
async function save(): Promise<void> {
  if (!cache) return
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch (e) {
    throw new Error('No se pudo guardar en este teléfono. Libera espacio o borra datos demo y vuelve a intentar.')
  }
  // Deja la copia pendiente para Google Drive. El worker la sube a la hora
  // y con la frecuencia elegidas en Configuración. Si Drive no responde,
  // el guardado local ya quedó hecho y no se bloquea.
  // Se agrupa en una ventana corta: guardar muchas veces seguidas (por ejemplo
  // al escribir) no debe convertir ni encolar la copia en cada tecla.
  scheduleDrivePending()
}
let drivePendingTimer: ReturnType<typeof setTimeout> | null = null
function scheduleDrivePending(): void {
  if (drivePendingTimer) clearTimeout(drivePendingTimer)
  drivePendingTimer = setTimeout(() => {
    drivePendingTimer = null
    void queueDrivePending()
  }, 2000)
}
async function queueDrivePending(): Promise<void> {
  try {
    const { Drive, driveAvailable } = await import('./driveBridge')
    if (!driveAvailable()) return
    const json = JSON.stringify({ app: 'ABCell Movil', exportedAt: nowStr(), data: cache })
    await Drive.queuePending({ json })
  } catch { /* sin Drive: el respaldo local sigue válido */ }
}
function withDays(order: Orden): Orden {
  return { ...order, dias_espera: daysBetween(new Date(), order.fecha_ingreso) }
}
const ACTIVE = (o: Orden) => o.estatus !== 'Entregado' && o.estatus !== 'Cancelado'

export const mobileApi = {
  async bootstrap() {
    const s = await load()
    let session: { user: string; role: 'admin' | 'user' } | null = null
    try {
      const raw = localStorage.getItem(SESSION_KEY)
      if (raw) {
        const parsed = JSON.parse(raw) as { user: string }
        const user = s.users.find((u) => normalizeUser(u.username) === normalizeUser(parsed.user))
        if (user) session = { user: user.username, role: user.role }
      }
    } catch { session = null }
    return { session, theme: s.config.theme }
  },

  async login(username: string, password: string): Promise<ActionResult<{ user: string; role: 'admin' | 'user' }>> {
    const s = await load()
    const name = normalizeUser(username)
    const user = s.users.find((u) => normalizeUser(u.username) === name)
    if (!user) return fail('Usuario o contraseña incorrectos.')
    const hash = await hashSecret(password)
    if (hash !== user.passwordHash) return fail('Usuario o contraseña incorrectos.')
    try { localStorage.setItem(SESSION_KEY, JSON.stringify({ user: user.username })) } catch { /* noop */ }
    return ok({ user: user.username, role: user.role }, 'Sesión iniciada.')
  },

  async logout() {
    try { localStorage.removeItem(SESSION_KEY) } catch { /* noop */ }
  },

  async listUsers() {
    const s = await load()
    return s.users.map((u) => ({ username: u.username, role: u.role, createdAt: u.createdAt }))
  },

  async createUser(masterCode: string, username: string, password: string, role: 'admin' | 'user'): Promise<ActionResult> {
    if (masterCode !== MASTER_CODE) return fail('La clave maestra no es correcta.')
    const name = clean(username)
    if (name.length < 3) return fail('El usuario debe tener al menos 3 caracteres.')
    if (password.length < 4) return fail('La contraseña debe tener al menos 4 caracteres.')
    const s = await load()
    if (s.users.some((u) => normalizeUser(u.username) === normalizeUser(name))) return fail('Ese usuario ya existe.')
    s.users.push({ username: name, passwordHash: await hashSecret(password), role, createdAt: nowStr() })
    await save()
    return ok(undefined, `Usuario «${name}» creado.`)
  },

  async deleteUser(masterCode: string, username: string): Promise<ActionResult> {
    if (masterCode !== MASTER_CODE) return fail('La clave maestra no es correcta.')
    const s = await load()
    if (normalizeUser(username) === DEFAULT_USERNAME) return fail('No puedes borrar el usuario por defecto.')
    if (s.users.length <= 1) return fail('Debe quedar al menos un usuario.')
    s.users = s.users.filter((u) => normalizeUser(u.username) !== normalizeUser(username))
    await save()
    return ok(undefined, 'Usuario borrado.')
  },

  async renameCurrentUser(currentPassword: string, newUsername: string, newPassword?: string): Promise<ActionResult<{ user: string; role: 'admin' | 'user' }>> {
    const s = await load()
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return fail('No hay sesión activa.')
    const { user } = JSON.parse(raw) as { user: string }
    const rec = s.users.find((u) => normalizeUser(u.username) === normalizeUser(user))
    if (!rec) return fail('Usuario no encontrado.')
    if ((await hashSecret(currentPassword)) !== rec.passwordHash) return fail('La contraseña actual no es correcta.')
    const name = clean(newUsername)
    if (name.length < 3) return fail('El usuario debe tener al menos 3 caracteres.')
    if (s.users.some((u) => u !== rec && normalizeUser(u.username) === normalizeUser(name))) return fail('Ese usuario ya existe.')
    const next = (newPassword ?? '').trim()
    if (next && next.length < 4) return fail('La contraseña debe tener al menos 4 caracteres.')
    rec.username = name
    if (next) rec.passwordHash = await hashSecret(next)
    await save()
    try {
      localStorage.setItem(SESSION_KEY, JSON.stringify({ user: rec.username }))
      localStorage.setItem('abcell_movil_remember_user', rec.username)
      if (next) localStorage.setItem('abcell_movil_remember_pass', next)
    } catch { /* noop */ }
    return ok({ user: rec.username, role: rec.role }, `Usuario actualizado a «${rec.username}».`)
  },

  async changeMyPassword(current: string, next: string): Promise<ActionResult> {
    const s = await load()
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return fail('No hay sesión activa.')
    const { user } = JSON.parse(raw) as { user: string }
    const rec = s.users.find((u) => normalizeUser(u.username) === normalizeUser(user))
    if (!rec) return fail('Usuario no encontrado.')
    if ((await hashSecret(current)) !== rec.passwordHash) return fail('La contraseña actual no es correcta.')
    if (next.length < 4) return fail('La contraseña debe tener al menos 4 caracteres.')
    rec.passwordHash = await hashSecret(next)
    await save()
    return ok(undefined, 'Contraseña actualizada.')
  },

  verifyMaster(code: string): boolean { return isMaster(code) },

  // ---- Notas (guardar e imprimir) ----
  async listNotes(): Promise<Nota[]> {
    const s = await load()
    return [...s.notes].sort((a, b) => b.id - a.id)
  },
  async createNote(input: NotaInput): Promise<Nota> {
    const s = await load()
    const at = nowStr()
    const note: Nota = { id: s.nextNoteId++, titulo: clean(input.titulo) || 'Sin título', cuerpo: clean(input.cuerpo), fecha: at, actualizacion: at }
    s.notes.push(note); await save(); return note
  },
  async updateNote(id: number, input: NotaInput): Promise<Nota | null> {
    const s = await load()
    const note = s.notes.find((n) => n.id === id)
    if (!note) return null
    note.titulo = clean(input.titulo) || 'Sin título'; note.cuerpo = clean(input.cuerpo); note.actualizacion = nowStr()
    await save(); return note
  },
  async removeNote(id: number, code: string): Promise<ActionResult> {
    if (!isMaster(code)) return fail('La clave maestra no es correcta.')
    const s = await load(); s.notes = s.notes.filter((n) => n.id !== id); await save()
    return ok(undefined, 'Nota borrada.')
  },

  // ---- Borrado total (todo lo registrado en el programa) ----
  async eraseAllData(code: string): Promise<ActionResult> {
    if (!isMaster(code)) return fail('La clave maestra no es correcta.')
    cache = await blankState()
    await save()
    try {
      localStorage.removeItem(SESSION_KEY)
      localStorage.removeItem('abcell_movil_remember_user')
      localStorage.removeItem('abcell_movil_remember_pass')
    } catch { /* noop */ }
    return ok(undefined, 'Todos los datos fueron borrados. Solo queda el acceso inicial.')
  },

  // ---- Datos demo para revisar las funciones (pide clave maestra) ----
  async loadDemoData(code: string): Promise<ActionResult> {
    if (!isMaster(code)) return fail('La clave maestra no es correcta.')
    const s = await load()
    if (s.demoLoaded) return fail('Los datos demo ya están cargados. Borra todo y vuelve a cargarlos si quieres empezar de cero.')
    const diasAtras = (n: number) => { const d = new Date(); d.setDate(d.getDate() - n); return nowStr(d) }
    s.config = {
      ...s.config,
      nombre_establecimiento: 'Taller Demo ABCell', telefono: '5500000000', direccion: 'Calle Demo 123, Centro',
      politicas_garantia: DEFAULT_WARRANTY,
      texto_agradecimiento: 'Gracias por confiar en Taller Demo.', simbolo_moneda: '$', codigo_pais: '52',
    }
    s.locations.push(
      { id: s.nextLocationId++, nombre: 'Recepción', tipo: 'Mueble', descripcion: 'Entrada del taller', activo: true },
      { id: s.nextLocationId++, nombre: 'Banco 1', tipo: 'Mesa de trabajo', descripcion: 'Reparación de celulares', activo: true },
      { id: s.nextLocationId++, nombre: 'Estantería A', tipo: 'Estantería', descripcion: 'Equipos en espera', activo: true },
    )
    s.services.push(
      { id: s.nextServiceId++, categoria: 'Celulares', marca: 'Samsung', modelo: 'Galaxy A54', nombre: 'Cambio de pantalla (demo)', precio: 1499, activo: true },
      { id: s.nextServiceId++, categoria: 'Celulares', marca: 'Apple', modelo: 'iPhone 12', nombre: 'Cambio de batería (demo)', precio: 899, activo: true },
      { id: s.nextServiceId++, categoria: 'Celulares', marca: '', modelo: '', nombre: 'Diagnóstico sin costo (demo)', precio: 0, activo: true },
      { id: s.nextServiceId++, categoria: 'Consolas', marca: 'Sony', modelo: 'PlayStation 5', nombre: 'Limpieza y pasta térmica (demo)', precio: 649, activo: true },
    )
    s.inventory.push(
      { id: s.nextInventoryId++, codigo: 'DEMO-001', nombre: 'Pantalla Galaxy A54 (demo)', categoria: 'Pantallas', marca_modelo: 'Samsung Galaxy A54', stock: 4, stock_minimo: 2, costo_compra: 950, precio_venta: 1499, ubicacion: 'Estantería A', notas: 'Producto demo', fecha_actualizacion: diasAtras(1) },
      { id: s.nextInventoryId++, codigo: 'DEMO-002', nombre: 'Batería iPhone 12 (demo)', categoria: 'Baterías', marca_modelo: 'Apple iPhone 12', stock: 1, stock_minimo: 2, costo_compra: 420, precio_venta: 899, ubicacion: 'Banco 1', notas: 'Stock bajo demo', fecha_actualizacion: diasAtras(2) },
      { id: s.nextInventoryId++, codigo: 'DEMO-003', nombre: 'Centro de carga USB-C (demo)', categoria: 'Refacciones', marca_modelo: 'Universal', stock: 0, stock_minimo: 3, costo_compra: 120, precio_venta: 250, ubicacion: 'Estantería A', notas: 'Agotado demo', fecha_actualizacion: diasAtras(3) },
    )
    const mk = (o: Partial<Orden> & { folio: number }) => ({ cliente_nombre: '', cliente_tel: '', categoria: 'Celulares', marca: '', modelo: '', color: '', imei: '', pin_pass: '', patron: 'Sin patrón', estado_fisico: '', falla: '', servicio_nombre: '', ubicacion: 'Sin asignar', estatus: 'Recibido' as const, costo_repuesto: 0, costo_total: 0, anticipo: 0, saldo: 0, metodo_pago: 'Efectivo', notas_internas: '', fecha_ingreso: diasAtras(0), fecha_actualizacion: diasAtras(0), dias_espera: 0, ...o })
    const f1 = s.nextFolio++; const f2 = s.nextFolio++; const f3 = s.nextFolio++
    s.orders.push(
      mk({ folio: f1, cliente_nombre: 'Cliente Demo Uno', cliente_tel: '5511111111', marca: 'Samsung', modelo: 'Galaxy A54', imei: '352099001234561', falla: 'Pantalla rota (demo)', servicio_nombre: 'Cambio de pantalla (demo)', estatus: 'En reparación', costo_total: 1499, anticipo: 700, saldo: 799, ubicacion: 'Banco 1', fecha_ingreso: diasAtras(1), fecha_actualizacion: diasAtras(0) }),
      mk({ folio: f2, cliente_nombre: 'Cliente Demo Dos', cliente_tel: '5522222222', marca: 'Apple', modelo: 'iPhone 12', falla: 'Batería se descarga rápido (demo)', servicio_nombre: 'Cambio de batería (demo)', estatus: 'Listo para entregar', costo_total: 899, anticipo: 899, saldo: 0, ubicacion: 'Recepción', fecha_ingreso: diasAtras(4), fecha_actualizacion: diasAtras(1) }),
      mk({ folio: f3, cliente_nombre: 'Cliente Demo Tres', cliente_tel: '5533333333', marca: 'Sony', modelo: 'PlayStation 5', falla: 'Se calienta mucho (demo)', servicio_nombre: 'Limpieza y pasta térmica (demo)', estatus: 'Recibido', costo_total: 649, anticipo: 300, saldo: 349, ubicacion: 'Estantería A', fecha_ingreso: diasAtras(8), fecha_actualizacion: diasAtras(8) }),
    )
    s.payments.push(
      { id: s.nextPaymentId++, folio: f1, monto: 700, metodo_pago: 'Efectivo', fecha: diasAtras(1), cliente_nombre: 'Cliente Demo Uno', equipo: 'Samsung Galaxy A54' },
      { id: s.nextPaymentId++, folio: f2, monto: 899, metodo_pago: 'Transferencia', fecha: diasAtras(4), cliente_nombre: 'Cliente Demo Dos', equipo: 'Apple iPhone 12' },
      { id: s.nextPaymentId++, folio: f3, monto: 300, metodo_pago: 'Efectivo', fecha: diasAtras(8), cliente_nombre: 'Cliente Demo Tres', equipo: 'Sony PlayStation 5' },
    )
    s.notes.push(
      { id: s.nextNoteId++, titulo: 'Nota demo — revisar inventario', cuerpo: 'Revisar stock bajo de baterías y pedir más centros de carga.', fecha: diasAtras(0), actualizacion: diasAtras(0) },
      { id: s.nextNoteId++, titulo: 'Nota demo — aviso a cliente', cuerpo: 'Llamar al Cliente Demo Uno cuando la pantalla esté lista.', fecha: diasAtras(0), actualizacion: diasAtras(0) },
    )
    s.demoLoaded = true
    await save()
    return ok(undefined, 'Datos demo cargados: 3 órdenes, clientes, catálogo, servicios, inventario y notas.')
  },

  async getConfig(): Promise<ConfiguracionTaller> { return (await load()).config },
  async updateConfig(input: ConfiguracionTallerInput & { logo_data_url?: string }): Promise<ConfiguracionTaller> {
    const s = await load()
    s.config = { ...s.config, ...input }
    await save()
    return s.config
  },

  async metrics(categoria = 'Todas'): Promise<MetricasDashboard> {
    const s = await load()
    const now = new Date()
    const all = s.orders.filter((o) => categoria === 'Todas' || o.categoria === categoria)
    const active = all.filter(ACTIVE)
    const ready = all.filter((o) => o.estatus === 'Listo para entregar')
    const sorted = [...all].sort((a, b) => b.folio - a.folio)
    return {
      activas: active.length,
      por_entregar: ready.length,
      guardados_7: active.filter((o) => daysBetween(now, o.fecha_ingreso) >= 7).length,
      anticipos_totales: all.reduce((sum, o) => sum + o.anticipo, 0),
      saldos_pendientes: active.reduce((sum, o) => sum + o.saldo, 0),
      lista_por_entregar: ready.slice(0, 15).map(withDays),
      actividad_reciente: sorted.slice(0, 8).map(withDays),
    }
  },

  async listOrders(f: FiltrosOrden): Promise<Orden[]> {
    const s = await load()
    const q = clean(f.busqueda).toLowerCase()
    return s.orders
      .filter((o) => (f.estatus === 'Todos' || !f.estatus || o.estatus === f.estatus))
      .filter((o) => (f.categoria === 'Todas' || !f.categoria || o.categoria === f.categoria))
      .filter((o) => !q || [String(o.folio), o.cliente_nombre, o.cliente_tel, o.marca, o.modelo, o.falla, o.ubicacion].join(' ').toLowerCase().includes(q))
      .sort((a, b) => b.folio - a.folio)
      .map(withDays)
  },

  async getOrder(folio: number): Promise<Orden | null> {
    const s = await load()
    const o = s.orders.find((x) => x.folio === folio)
    return o ? withDays(o) : null
  },

  async createOrder(input: NuevaOrden): Promise<Orden> {
    const s = await load()
    const folio = s.nextFolio++
    const total = money(input.costo_total)
    const deposit = money(input.anticipo)
    const at = nowStr()
    const order: Orden = {
      folio, cliente_nombre: clean(input.cliente_nombre), cliente_tel: clean(input.cliente_tel),
      categoria: clean(input.categoria) || 'Celulares', marca: clean(input.marca), modelo: clean(input.modelo),
      color: clean(input.color), imei: clean(input.imei), pin_pass: clean(input.pin_pass),
      patron: clean(input.patron) || 'Sin patrón', estado_fisico: clean(input.estado_fisico),
      falla: clean(input.falla), servicio_nombre: clean(input.servicio_nombre),
      ubicacion: clean(input.ubicacion) || 'Sin asignar', estatus: 'Recibido',
      costo_repuesto: money(input.costo_repuesto), costo_total: total, anticipo: deposit,
      saldo: Math.max(0, total - deposit), metodo_pago: clean(input.metodo_pago) || 'Efectivo',
      notas_internas: clean(input.notas_internas), fecha_ingreso: at, fecha_actualizacion: at, dias_espera: 0,
    }
    s.orders.push(order)
    if (deposit > 0) {
      s.payments.push({ id: s.nextPaymentId++, folio, monto: deposit, metodo_pago: order.metodo_pago, fecha: at, cliente_nombre: order.cliente_nombre, equipo: `${order.marca} ${order.modelo}`.trim() })
    }
    await save()
    return withDays(order)
  },

  async updateOrder(folio: number, input: ActualizacionOrden): Promise<Orden | null> {
    const s = await load()
    const o = s.orders.find((x) => x.folio === folio)
    if (!o) return null
    o.cliente_nombre = clean(input.cliente_nombre); o.cliente_tel = clean(input.cliente_tel)
    o.categoria = clean(input.categoria); o.marca = clean(input.marca); o.modelo = clean(input.modelo)
    o.color = clean(input.color); o.imei = clean(input.imei); o.pin_pass = clean(input.pin_pass)
    o.patron = clean(input.patron); o.estado_fisico = clean(input.estado_fisico); o.falla = clean(input.falla)
    o.servicio_nombre = clean(input.servicio_nombre); o.ubicacion = clean(input.ubicacion)
    o.estatus = input.estatus; o.costo_repuesto = money(input.costo_repuesto); o.costo_total = money(input.costo_total)
    o.metodo_pago = clean(input.metodo_pago) || o.metodo_pago; o.notas_internas = clean(input.notas_internas)
    o.saldo = Math.max(0, o.costo_total - o.anticipo)
    o.fecha_actualizacion = nowStr()
    await save()
    return withDays(o)
  },

  async updateStatus(input: EstadoUbicacionInput): Promise<Orden | null> {
    const s = await load()
    const o = s.orders.find((x) => x.folio === input.folio)
    if (!o) return null
    const at = nowStr()
    o.estatus = input.estatus
    if (clean(input.ubicacion)) o.ubicacion = clean(input.ubicacion)
    if (input.liquidar_al_entregar && input.estatus === 'Entregado' && o.saldo > 0) {
      const method = clean(input.metodo_pago_entrega) || 'Efectivo'
      s.payments.push({ id: s.nextPaymentId++, folio: o.folio, monto: o.saldo, metodo_pago: method, fecha: at, cliente_nombre: o.cliente_nombre, equipo: `${o.marca} ${o.modelo}`.trim() })
      o.anticipo = money(o.anticipo + o.saldo)
      o.saldo = 0
      o.metodo_pago = method
    }
    o.fecha_actualizacion = at
    await save()
    return withDays(o)
  },

  async removeOrder(folio: number, code: string): Promise<ActionResult> {
    if (code.trim() !== MASTER_CODE) return fail('La clave maestra no es correcta.')
    const s = await load()
    s.orders = s.orders.filter((o) => o.folio !== folio)
    s.payments = s.payments.filter((p) => p.folio !== folio)
    await save()
    return ok(undefined, 'Orden borrada.')
  },

  async listPayments(folio: number): Promise<PagoOrden[]> {
    const s = await load()
    return s.payments.filter((p) => p.folio === folio).sort((a, b) => a.id - b.id)
  },

  async addPayment(input: NuevoPago): Promise<Orden | null> {
    const s = await load()
    const o = s.orders.find((x) => x.folio === input.folio)
    if (!o) return null
    const amount = money(input.monto)
    if (amount <= 0) return o
    const at = nowStr()
    s.payments.push({ id: s.nextPaymentId++, folio: o.folio, monto: amount, metodo_pago: clean(input.metodo_pago) || 'Efectivo', fecha: at, cliente_nombre: o.cliente_nombre, equipo: `${o.marca} ${o.modelo}`.trim() })
    o.anticipo = money(o.anticipo + amount)
    o.saldo = Math.max(0, money(o.costo_total - o.anticipo))
    o.metodo_pago = clean(input.metodo_pago) || o.metodo_pago
    o.fecha_actualizacion = at
    await save()
    return withDays(o)
  },

  async paymentHistory(f: FiltrosPagos): Promise<PagoOrden[]> {
    const s = await load()
    const q = clean(f.busqueda).toLowerCase()
    return s.payments
      .filter((p) => (!f.desde || p.fecha.slice(0, 10) >= f.desde) && (!f.hasta || p.fecha.slice(0, 10) <= f.hasta))
      .filter((p) => (!f.metodo_pago || f.metodo_pago === 'Todos' || p.metodo_pago === f.metodo_pago))
      .filter((p) => !q || `${p.folio} ${p.cliente_nombre} ${p.equipo}`.toLowerCase().includes(q))
      .sort((a, b) => b.id - a.id)
  },

  async financeReport(): Promise<ReporteFinanciero> {
    const s = await load()
    const now = new Date()
    const day = nowStr(now).slice(0, 10)
    const month = day.slice(0, 7)
    const byCat = new Map<string, ReporteCategoria>()
    for (const o of s.orders) {
      const c = byCat.get(o.categoria) ?? { categoria: o.categoria, ordenes: 0, facturado: 0, costo_rep: 0, ganancia: 0 }
      c.ordenes += 1; c.facturado += o.costo_total; c.costo_rep += o.costo_repuesto; c.ganancia += o.costo_total - o.costo_repuesto
      byCat.set(o.categoria, c)
    }
    const monthPayments = s.payments.filter((p) => p.fecha.slice(0, 7) === month)
    return {
      ingresos_diarios: s.payments.filter((p) => p.fecha.slice(0, 10) === day).reduce((a, p) => a + p.monto, 0),
      ingresos_mensuales: monthPayments.reduce((a, p) => a + p.monto, 0),
      saldos_pendientes: s.orders.filter(ACTIVE).reduce((a, o) => a + o.saldo, 0),
      ganancia_neta_mes: Array.from(byCat.values()).reduce((a, c) => a + c.ganancia, 0),
      por_categoria: Array.from(byCat.values()),
    }
  },

  async listClients(busqueda = ''): Promise<ClienteResumen[]> {
    const s = await load()
    const map = new Map<string, ClienteResumen>()
    for (const o of s.orders) {
      const key = `${o.cliente_nombre.trim().toLowerCase()}|${o.cliente_tel.trim()}`
      const c = map.get(key) ?? { id: key, nombre: o.cliente_nombre, telefono: o.cliente_tel, total_ordenes: 0, total_facturado: 0, saldo_pendiente: 0 }
      c.total_ordenes += 1; c.total_facturado += o.costo_total; c.saldo_pendiente += o.saldo
      map.set(key, c)
    }
    const q = clean(busqueda).toLowerCase()
    return Array.from(map.values()).filter((c) => !q || `${c.nombre} ${c.telefono}`.toLowerCase().includes(q))
  },

  async ordersByClient(cliente: ClienteClave): Promise<Orden[]> {
    const s = await load()
    return s.orders
      .filter((o) => o.cliente_nombre.trim().toLowerCase() === cliente.nombre.trim().toLowerCase() && o.cliente_tel.trim() === cliente.telefono.trim())
      .sort((a, b) => b.folio - a.folio).map(withDays)
  },

  async listServices(activeOnly = false): Promise<ServicioCatalogo[]> {
    const s = await load()
    return s.services.filter((x) => !activeOnly || x.activo).sort((a, b) => a.id - b.id)
  },
  async createService(input: ServicioInput): Promise<ServicioCatalogo> {
    const s = await load()
    const item: ServicioCatalogo = { id: s.nextServiceId++, categoria: clean(input.categoria), marca: clean(input.marca), modelo: clean(input.modelo), nombre: clean(input.nombre), precio: money(input.precio), activo: input.activo !== false }
    s.services.push(item); await save(); return item
  },
  async updateService(id: number, input: ServicioInput): Promise<ServicioCatalogo | null> {
    const s = await load()
    const item = s.services.find((x) => x.id === id)
    if (!item) return null
    item.categoria = clean(input.categoria); item.marca = clean(input.marca); item.modelo = clean(input.modelo)
    item.nombre = clean(input.nombre); item.precio = money(input.precio); item.activo = input.activo !== false
    await save(); return item
  },
  async removeService(id: number, code: string): Promise<ActionResult> {
    if (code.trim() !== MASTER_CODE) return fail('La clave maestra no es correcta.')
    const s = await load(); s.services = s.services.filter((x) => x.id !== id); await save()
    return ok(undefined, 'Servicio borrado.')
  },

  async listLocations(activeOnly = false): Promise<Ubicacion[]> {
    const s = await load()
    return s.locations.filter((x) => !activeOnly || x.activo).sort((a, b) => a.id - b.id)
  },
  async createLocation(input: UbicacionInput): Promise<Ubicacion> {
    const s = await load()
    const item: Ubicacion = { id: s.nextLocationId++, nombre: clean(input.nombre), tipo: clean(input.tipo), descripcion: clean(input.descripcion), activo: true }
    s.locations.push(item); await save(); return item
  },
  async updateLocation(id: number, input: UbicacionInput): Promise<Ubicacion | null> {
    const s = await load()
    const item = s.locations.find((x) => x.id === id)
    if (!item) return null
    item.nombre = clean(input.nombre); item.tipo = clean(input.tipo); item.descripcion = clean(input.descripcion)
    await save(); return item
  },
  async removeLocation(id: number, code: string): Promise<ActionResult> {
    if (code.trim() !== MASTER_CODE) return fail('La clave maestra no es correcta.')
    const s = await load(); s.locations = s.locations.filter((x) => x.id !== id); await save()
    return ok(undefined, 'Ubicación borrada.')
  },

  async listInventory(f: FiltrosInventario = { busqueda: '', categoria: 'Todas' }): Promise<ProductoInventario[]> {
    const s = await load()
    const q = clean(f.busqueda).toLowerCase()
    return s.inventory
      .filter((x) => (f.categoria === 'Todas' || !f.categoria || x.categoria === f.categoria))
      .filter((x) => !q || `${x.codigo} ${x.nombre} ${x.marca_modelo} ${x.categoria}`.toLowerCase().includes(q))
      .sort((a, b) => a.id - b.id)
  },
  async inventorySummary(): Promise<ResumenInventario> {
    const s = await load()
    return {
      total_productos: s.inventory.length,
      unidades_totales: s.inventory.reduce((a, x) => a + x.stock, 0),
      valor_inventario: s.inventory.reduce((a, x) => a + x.stock * x.costo_compra, 0),
      stock_bajo: s.inventory.filter((x) => x.stock > 0 && x.stock <= x.stock_minimo).length,
      agotados: s.inventory.filter((x) => x.stock <= 0).length,
    }
  },
  async createInventory(input: ProductoInventarioInput): Promise<ProductoInventario> {
    const s = await load()
    const item: ProductoInventario = {
      id: s.nextInventoryId++, codigo: clean(input.codigo), nombre: clean(input.nombre), categoria: clean(input.categoria),
      marca_modelo: clean(input.marca_modelo), stock: Math.trunc(money(input.stock)), stock_minimo: Math.trunc(money(input.stock_minimo)),
      costo_compra: money(input.costo_compra), precio_venta: money(input.precio_venta), ubicacion: clean(input.ubicacion),
      notas: clean(input.notas), fecha_actualizacion: nowStr(),
    }
    s.inventory.push(item); await save(); return item
  },
  async updateInventory(id: number, input: ProductoInventarioInput): Promise<ProductoInventario | null> {
    const s = await load()
    const item = s.inventory.find((x) => x.id === id)
    if (!item) return null
    item.codigo = clean(input.codigo); item.nombre = clean(input.nombre); item.categoria = clean(input.categoria)
    item.marca_modelo = clean(input.marca_modelo); item.stock = Math.trunc(money(input.stock)); item.stock_minimo = Math.trunc(money(input.stock_minimo))
    item.costo_compra = money(input.costo_compra); item.precio_venta = money(input.precio_venta)
    item.ubicacion = clean(input.ubicacion); item.notas = clean(input.notas); item.fecha_actualizacion = nowStr()
    await save(); return item
  },
  async adjustStock(id: number, delta: number): Promise<ActionResult<ProductoInventario>> {
    const s = await load()
    const item = s.inventory.find((x) => x.id === id)
    if (!item) return fail('Producto no encontrado.')
    item.stock = Math.max(0, item.stock + Math.trunc(delta))
    item.fecha_actualizacion = nowStr()
    await save()
    return ok(item, 'Stock actualizado.')
  },
  async removeInventory(id: number, code: string): Promise<ActionResult> {
    if (code.trim() !== MASTER_CODE) return fail('La clave maestra no es correcta.')
    const s = await load(); s.inventory = s.inventory.filter((x) => x.id !== id); await save()
    return ok(undefined, 'Producto borrado.')
  },

  async backupJson(): Promise<string> {
    const s = await load()
    return JSON.stringify({ app: 'ABCell Movil', exportedAt: nowStr(), data: s })
  },

  async applyRestoredJson(json: string): Promise<ActionResult> {
    let parsed: { data?: MobileState }
    try { parsed = JSON.parse(json) as { data?: MobileState } } catch {
      return fail('El archivo de respaldo no es válido. No se restauró nada.')
    }
    const d = parsed.data
    if (!d || !Array.isArray(d.orders) || !Array.isArray(d.users) || d.users.length === 0) {
      return fail('El respaldo no contiene datos válidos. No se restauró nada.')
    }
    const restored: MobileState = {
      ...d,
      config: { ...defaultConfig(), ...(d.config ?? {}) },
      payments: Array.isArray(d.payments) ? d.payments : [],
      inventory: Array.isArray(d.inventory) ? d.inventory : [],
      services: Array.isArray(d.services) ? d.services : [],
      locations: Array.isArray(d.locations) ? d.locations : [],
      notes: Array.isArray(d.notes) ? d.notes : [],
      nextFolio: typeof d.nextFolio === 'number' ? d.nextFolio : d.orders.reduce((m, o) => Math.max(m, o.folio), 0) + 1,
      nextPaymentId: typeof d.nextPaymentId === 'number' ? d.nextPaymentId : d.payments.reduce((m, p) => Math.max(m, p.id), 0) + 1,
      nextInventoryId: typeof d.nextInventoryId === 'number' ? d.nextInventoryId : d.inventory.reduce((m, p) => Math.max(m, p.id), 0) + 1,
      nextServiceId: typeof d.nextServiceId === 'number' ? d.nextServiceId : d.services.reduce((m, p) => Math.max(m, p.id), 0) + 1,
      nextNoteId: typeof d.nextNoteId === 'number' ? d.nextNoteId : d.notes.reduce((m, p) => Math.max(m, p.id), 0) + 1,
      nextLocationId: typeof d.nextLocationId === 'number' ? d.nextLocationId : d.locations.reduce((m, p) => Math.max(m, p.id), 0) + 1,
      demoLoaded: Boolean(d.demoLoaded),
    }
    if (!restored.config.politicas_garantia.trim() || restored.config.politicas_garantia.includes('Garantía demo')) {
      restored.config.politicas_garantia = DEFAULT_WARRANTY
    }
    cache = restored
    await save()
    return ok(undefined, `Respaldo restaurado: ${restored.orders.length} órdenes, ${restored.users.length} usuarios.`)
  },

  async saveDriveSchedule(frequency: 'off' | 'daily' | 'weekly' | 'monthly', time: string): Promise<void> {
    const s = await load()
    s.driveFrequency = frequency
    s.driveTime = time
    await save()
    try {
      const { Drive, driveAvailable } = await import('./driveBridge')
      if (driveAvailable()) await Drive.configureSchedule({ frequency, time })
    } catch { /* el guardado local ya quedó hecho */ }
  },

  async getDriveSchedule(): Promise<{ frequency: 'off' | 'daily' | 'weekly' | 'monthly'; time: string }> {
    const s = await load()
    return { frequency: s.driveFrequency ?? 'off', time: s.driveTime ?? '02:00' }
  },

  async createBackup(): Promise<ActionResult<BackupResult>> {
    const s = await load()
    const at = nowStr()
    const blob = JSON.stringify({ app: 'ABCell Movil', exportedAt: at, data: s }, null, 2)
    // Descarga el respaldo como archivo en el navegador/WebView cuando aplica.
    try {
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/json' }))
      const a = document.createElement('a')
      a.href = url; a.download = `abcell-movil-respaldo-${at.replace(/[: ]/g, '-')}.json`
      document.body.appendChild(a); a.click(); a.remove()
      URL.revokeObjectURL(url)
    } catch { /* en WebView puede no descargar; el respaldo queda en el JSON */ }
    return ok({ path: 'respaldo descargado', at }, 'Respaldo creado.')
  },

  async resetAll(code: string): Promise<ActionResult> {
    return this.eraseAllData(code)
  },

  ticketText(order: Orden, config: ConfiguracionTaller): string {
    const items = [
      `${config.nombre_establecimiento}`, `#${String(order.folio).padStart(4, '0')}`,
      `Cliente: ${order.cliente_nombre} ${order.cliente_tel ? `(${order.cliente_tel})` : ''}`,
      `Equipo: ${order.marca} ${order.modelo} ${order.color ? `· ${order.color}` : ''}`,
      order.imei ? `IMEI: ${order.imei}` : '', `Falla: ${order.falla}`,
      order.servicio_nombre ? `Servicio: ${order.servicio_nombre}` : '',
      `Total: ${config.simbolo_moneda}${order.costo_total.toFixed(2)}  Anticipo: ${config.simbolo_moneda}${order.anticipo.toFixed(2)}  Saldo: ${config.simbolo_moneda}${order.saldo.toFixed(2)}`,
      `Estatus: ${order.estatus}`, order.notas_internas ? `Notas: ${order.notas_internas}` : '',
      config.politicas_garantia || '', config.texto_agradecimiento || '',
    ].filter(Boolean)
    return items.join('\n')
  },

  whatsappUrl(order: Orden, config: ConfiguracionTaller, tipo: 'recibido' | 'listo' | 'recordatorio' | 'custom'): WhatsAppResultLike {
    const tpl = tipo === 'listo' ? config.plantilla_listo : tipo === 'recordatorio' ? config.plantilla_recordatorio : tipo === 'custom' ? config.plantilla_custom : config.plantilla_recibido
    const equipo = `${order.marca} ${order.modelo}`.trim()
    const text = tpl
      .replaceAll('{cliente}', order.cliente_nombre)
      .replaceAll('{negocio}', config.nombre_establecimiento)
      .replaceAll('{equipo}', equipo)
      .replaceAll('{folio}', `#${String(order.folio).padStart(4, '0')}`)
      .replaceAll('{falla}', order.falla)
      .replaceAll('{total}', `${config.simbolo_moneda}${order.costo_total.toFixed(2)}`)
      .replaceAll('{anticipo}', `${config.simbolo_moneda}${order.anticipo.toFixed(2)}`)
      .replaceAll('{saldo}', `${config.simbolo_moneda}${order.saldo.toFixed(2)}`)
    const phone = order.cliente_tel.replace(/\D/g, '')
    const prefix = phone && !phone.startsWith(config.codigo_pais) && phone.length <= 10 ? config.codigo_pais : ''
    const url = `https://wa.me/${prefix}${phone}?text=${encodeURIComponent(text)}`
    return { url, message: text, imageCopied: false }
  },
}

interface WhatsAppResultLike { url: string; message: string; imageCopied: boolean }
