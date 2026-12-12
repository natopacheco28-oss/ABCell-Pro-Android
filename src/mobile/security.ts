/** Seguridad local de ABCell Movil. La clave maestra protege crear usuarios y borrar datos. */
export const MASTER_CODE = '1208'
export const DEFAULT_USERNAME = 'nato'
export const DEFAULT_PASSWORD = '1208'

export function isMaster(code: string): boolean { return code.trim() === MASTER_CODE }

async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export async function hashSecret(secret: string): Promise<string> {
  return sha256(`abcell-movil:${secret}`)
}

export function normalizeUser(value: string): string {
  return value.trim().toLowerCase()
}
