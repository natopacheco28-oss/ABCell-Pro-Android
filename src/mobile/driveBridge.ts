import { registerPlugin, type PluginListenerHandle } from '@capacitor/core'

export interface DriveAccount { email: string; connected: boolean }
export interface DriveBackupInfo { fileId: string; name: string; size: number; modifiedTime: string }
export interface DriveRestoreResult { email: string; fileName: string; modifiedTime: string; json: string }

interface DrivePlugin {
  getStatus(): Promise<DriveAccount>
  connect(): Promise<DriveAccount>
  disconnect(): Promise<{ ok: boolean }>
  configureSchedule(input: { frequency: string; time: string }): Promise<{ ok: boolean }>
  getSchedule(): Promise<{ frequency: string; time: string; lastRun: string; lastResult: string }>
  uploadNow(input: { json: string }): Promise<{ ok: boolean; fileId: string; name: string; size: number; modifiedTime: string }>
  queuePending(input: { json: string }): Promise<{ ok: boolean }>
  downloadLatest(): Promise<DriveRestoreResult>
  addListener(event: 'driveStateChanged', callback: (payload: { connected: boolean; email?: string }) => void): Promise<PluginListenerHandle>
}

const fallback = {
  async getStatus() { return { email: '', connected: false } as DriveAccount },
  async connect() { throw new Error('La copia en Google Drive solo está disponible en la app Android instalada.') },
  async disconnect() { return { ok: true } },
  async configureSchedule() { return { ok: true } },
  async getSchedule() { return { frequency: 'off', time: '02:00', lastRun: '', lastResult: '' } },
  async uploadNow() { throw new Error('La copia en Google Drive solo está disponible en la app Android instalada.') },
  async queuePending() { return { ok: true } },
  async downloadLatest() { throw new Error('La copia en Google Drive solo está disponible en la app Android instalada.') },
  async addListener() { return { remove: async () => undefined } as PluginListenerHandle },
}

export const Drive = registerPlugin<DrivePlugin>('DriveBackup', { web: () => fallback })

export function driveAvailable(): boolean {
  try {
    return Boolean((window as unknown as { Capacitor?: { Plugins?: { DriveBackup?: unknown } } }).Capacitor?.Plugins?.DriveBackup)
  } catch { return false }
}
