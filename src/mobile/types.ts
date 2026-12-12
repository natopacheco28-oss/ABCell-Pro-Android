import type { ThemeName } from '../shared/api'

export interface AppUser {
  username: string
  passwordHash: string
  role: 'admin' | 'user'
  createdAt: string
}

export interface MobileState {
  orders: import('../shared/api').Orden[]
  payments: import('../shared/api').PagoOrden[]
  inventory: import('../shared/api').ProductoInventario[]
  services: import('../shared/api').ServicioCatalogo[]
  locations: import('../shared/api').Ubicacion[]
  notes: import('../shared/api').Nota[]
  config: import('../shared/api').ConfiguracionTaller
  users: AppUser[]
  nextFolio: number
  nextPaymentId: number
  nextInventoryId: number
  nextServiceId: number
  nextNoteId: number
  nextLocationId: number
  demoLoaded: boolean
  driveFrequency?: 'off' | 'daily' | 'weekly' | 'monthly'
  driveTime?: string
}
