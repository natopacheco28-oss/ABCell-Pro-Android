export const money = (value: number, symbol = '$'): string =>
  `${symbol}${new Intl.NumberFormat('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number.isFinite(value) ? value : 0)}`

export const folio = (value: number): string => `#${String(value).padStart(4, '0')}`

export function formatDate(value: string, includeTime = false): string {
  if (!value) return '—'
  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(value) ? value.replace(' ', 'T') : value
  const date = new Date(normalized)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat('es-MX', includeTime
    ? { dateStyle: 'short', timeStyle: 'short' }
    : { dateStyle: 'medium' }).format(date)
}

export function localDateInput(date = new Date()): string {
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

export function monthStartInput(): string {
  return `${localDateInput().slice(0, 8)}01`
}

export function numericValue(value: string): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

export function nonNegative(value: string): string {
  return String(Math.max(0, numericValue(value)))
}

export function compactError(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
