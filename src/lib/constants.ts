import type { OrderStatus, PaymentMethod } from '../shared/api'
import { EQUIPMENT_CATEGORIES, ORDER_STATUSES, PAYMENT_METHODS, SUBCATEGORIES_BY_CATEGORY } from '../shared/domain'

export const CATEGORIAS_EQUIPO = [...EQUIPMENT_CATEGORIES] as const

export const SUBCATEGORIAS_POR_CATEGORIA: Record<string, string[]> = Object.fromEntries(
  Object.entries(SUBCATEGORIES_BY_CATEGORY).map(([k, v]) => [k, [...v]])
)

export const ESTATUS_ORDEN: OrderStatus[] = [...ORDER_STATUSES] as OrderStatus[]

export const METODOS_PAGO: PaymentMethod[] = [...PAYMENT_METHODS] as PaymentMethod[]

export const CATEGORIAS_INVENTARIO = [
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

export const GARANTIA_EJEMPLO = [
  'Garantía únicamente en piezas calidad original',
  'No aplica garantía en equipos mojados o golpeados',
  'La garantía corre desde el día siguiente de haber sido notificado',
  'Garantía de 15 días en piezas calidad original',
  'Garantía válida únicamente presentando nota física o digital.',
  'Pasando 30 días no nos hacemos responsables de equipos olvidados.'
].join('\n')

export const ETAPAS = [
  { id: 'Todas', label: 'Todas', statuses: [] as OrderStatus[] },
  { id: 'Entrada', label: 'Entrada', statuses: ORDER_STATUSES.slice(0, 2) as unknown as OrderStatus[] },
  { id: 'Reparación', label: 'Reparación', statuses: ORDER_STATUSES.slice(2, 4) as unknown as OrderStatus[] },
  { id: 'Salida', label: 'Salida', statuses: ORDER_STATUSES.slice(4, 6) as unknown as OrderStatus[] }
] as const

export const CREDITO_DESARROLLADOR = 'powered by Nathanael Pacheco — Contáctanos al 986 110 7921 para desarrollo de sistemas a tu medida.'
