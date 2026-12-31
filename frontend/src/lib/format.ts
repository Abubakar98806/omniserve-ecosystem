import type { OrderStatus, OrderType } from './types'

const moneyFormatters = new Map<string, Intl.NumberFormat>()

export function formatMoney(amount: number, currency: string | null | undefined, compact = false): string {
  const code = currency || 'USD'
  const key = `${code}:${compact}`

  if (!moneyFormatters.has(key)) {
    moneyFormatters.set(
      key,
      new Intl.NumberFormat(undefined, {
        style: 'currency',
        currency: code,
        notation: compact ? 'compact' : 'standard',
        maximumFractionDigits: compact ? 1 : 2,
      }),
    )
  }

  return moneyFormatters.get(key)!.format(amount)
}

export function formatPriceDelta(amount: number, currency: string): string {
  if (amount === 0) {
    return ''
  }

  return `${amount > 0 ? '+' : '−'}${formatMoney(Math.abs(amount), currency)}`
}

/** 75 → "01:15", 3725 → "1:02:05". */
export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  const mm = String(m).padStart(2, '0')
  const ss = String(s).padStart(2, '0')

  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`
}

export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined) {
    return '—'
  }

  return minutes >= 60 ? `${Math.floor(minutes / 60)}h ${Math.round(minutes % 60)}m` : `${minutes.toFixed(1)} min`
}

/** Exact timestamp with seconds, in the given IANA timezone. */
export function formatTimestamp(iso: string | null | undefined, timeZone?: string): string {
  if (!iso) {
    return '—'
  }

  return new Intl.DateTimeFormat(undefined, {
    timeZone,
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date(iso))
}

export function formatTime(iso: string | null | undefined, timeZone?: string): string {
  if (!iso) {
    return '—'
  }

  return new Intl.DateTimeFormat(undefined, { timeZone, hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

/** 30 Dec 2026, in the reader's own order. */
export function formatDate(iso: string, timeZone?: string): string {
  return new Intl.DateTimeFormat(undefined, { timeZone, dateStyle: 'medium' }).format(new Date(iso))
}

/** "America/New_York" as people say it: "New York time". */
export function formatTimeZone(timeZone: string): string {
  return `${timeZone.split('/').at(-1)!.replaceAll('_', ' ')} time`
}

export function formatShortDate(date: string): string {
  const [y, m, d] = date.split('-').map(Number)

  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, d)))
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  pending: 'New',
  preparing: 'Preparing',
  ready: 'Ready',
  dispatched: 'Out for delivery',
  delivered: 'Completed',
  cancelled: 'Cancelled',
}

export const TYPE_LABELS: Record<OrderType, string> = {
  delivery: 'Delivery',
  pickup: 'Pickup',
  dine_in: 'Dine-in',
}

export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  return `${count} ${count === 1 ? singular : plural}`
}
