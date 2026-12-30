import { Bike, Check, Clock3, Flame, MapPin, MessageSquareWarning, ShoppingBag, UtensilsCrossed, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { cn } from '../../components/ui/cn'
import { formatClock, formatTime } from '../../lib/format'
import type { Order, OrderStatus, Role } from '../../lib/types'
import { canCancel, primaryAction, stageElapsedSeconds } from './kds-utils'

const TONES = {
  amber: 'bg-amber-400 text-amber-950 hover:bg-amber-300',
  emerald: 'bg-emerald-400 text-emerald-950 hover:bg-emerald-300',
  sky: 'bg-sky-400 text-sky-950 hover:bg-sky-300',
}

const TYPE_META = {
  delivery: { label: 'Delivery', icon: Bike, className: 'bg-violet-500/15 text-violet-300 ring-violet-400/30' },
  pickup: { label: 'Pickup', icon: ShoppingBag, className: 'bg-sky-500/15 text-sky-300 ring-sky-400/30' },
  dine_in: { label: 'Dine-in', icon: UtensilsCrossed, className: 'bg-teal-500/15 text-teal-300 ring-teal-400/30' },
}

interface Props {
  order: Order
  now: number
  skewMs: number
  timeZone?: string
  role: Role
  busy: boolean
  onTransition: (order: Order, status: OrderStatus) => void
}

export function OrderTicket({ order, now, skewMs, timeZone, role, busy, onTransition }: Props) {
  const [confirmCancel, setConfirmCancel] = useState(false)
  const elapsed = stageElapsedSeconds(order, now, skewMs)
  const target = order.timer.target_seconds
  const isLate = elapsed > target
  const isWarning = !isLate && elapsed > target * 0.75
  const progress = Math.min(100, (elapsed / Math.max(target, 1)) * 100)
  const isNew = order.status === 'pending' && now + skewMs - Date.parse(order.timeline.placed_at) < 60_000
  const action = primaryAction(order)
  const type = TYPE_META[order.type]
  const TypeIcon = type.icon

  useEffect(() => {
    if (!confirmCancel) {
      return
    }

    const id = window.setTimeout(() => setConfirmCancel(false), 3500)

    return () => window.clearTimeout(id)
  }, [confirmCancel])

  return (
    <article
      aria-label={`Order ${order.order_number}`}
      className={cn(
        'shrink-0 overflow-hidden rounded-xl border bg-night-raised shadow-md shadow-black/20 transition-colors duration-200',
        isLate ? 'border-rose-500/70 ring-1 ring-rose-500/50' : 'border-white/10 hover:border-white/20',
        isNew ? 'animate-ticket-in' : 'animate-fade-in',
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b border-white/5 px-4 pt-4 pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-bold tracking-tight whitespace-nowrap text-white text-lg">#{order.order_number}</h3>
            {isNew && <span className="rounded bg-yellow-300 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-yellow-950 uppercase">New</span>}
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={cn('inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset', type.className)}>
              <TypeIcon className="size-3" aria-hidden />
              {type.label}
              {order.type === 'dine_in' && order.table_number && ` · Table ${order.table_number}`}
            </span>
            {order.branch && (
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                <MapPin className="size-3" aria-hidden />
                {order.branch.name}
              </span>
            )}
          </div>
        </div>
        <div className="shrink-0 text-right">
          <p
            className={cn(
              'flex items-center justify-end gap-1 font-bold tabular-nums',
              'text-2xl',
              isLate ? 'text-rose-400' : isWarning ? 'text-amber-300' : 'text-emerald-300',
            )}
            aria-label={`Elapsed ${formatClock(elapsed)}${isLate ? ', running late' : ''}`}
          >
            {isLate && <Flame className="size-4 animate-pulse" aria-hidden />}
            {formatClock(elapsed)}
          </p>
          <p className="mt-0.5 text-[11px] whitespace-nowrap text-slate-400 tabular-nums">
            target {formatClock(target)} · in {formatTime(order.timeline.placed_at, timeZone)}
          </p>
        </div>
      </header>

      <div className="h-1 bg-white/5" aria-hidden>
        <div className={cn('h-full transition-[width] duration-1000 ease-linear', isLate ? 'bg-rose-500' : isWarning ? 'bg-amber-400' : 'bg-emerald-400')} style={{ width: `${progress}%` }} />
      </div>

      <div className="px-4 py-3">
        <p className="mb-2 truncate text-xs font-medium text-slate-400">{order.customer.name}</p>
        <ul className="space-y-2">
          {(order.items ?? []).map((item) => (
            <li key={item.id} className="flex gap-2.5">
              <span className="grid shrink-0 place-items-center rounded-md bg-white/10 font-bold text-white size-7 text-sm">
                {item.quantity}
              </span>
              <div className="min-w-0 flex-1">
                <p className="leading-snug font-semibold text-slate-100 text-[15px]">{item.name}</p>
                {item.modifiers.length > 0 && (
                  <ul className="mt-0.5 flex flex-wrap gap-1">
                    {item.modifiers.map((modifier) => (
                      <li key={`${modifier.group}-${modifier.option}`} className="rounded bg-amber-400/10 px-1.5 py-0.5 text-[11px] font-medium text-amber-200">
                        {modifier.option}
                      </li>
                    ))}
                  </ul>
                )}
                {item.notes && <p className="mt-0.5 text-xs text-rose-300 italic">“{item.notes}”</p>}
              </div>
            </li>
          ))}
        </ul>

        {order.notes && (
          <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-rose-500/10 px-2.5 py-2 text-xs font-medium text-rose-200 ring-1 ring-rose-500/20">
            <MessageSquareWarning className="mt-px size-3.5 shrink-0" aria-hidden />
            {order.notes}
          </p>
        )}
      </div>

      <footer className="flex gap-2 border-t border-white/5 p-3">
        {action ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => onTransition(order, action.target)}
            className={cn('flex h-12 flex-1 items-center justify-center gap-2 rounded-lg text-base font-bold transition active:scale-[0.98] disabled:opacity-60', TONES[action.tone])}
          >
            {action.target === 'preparing' ? <Flame className="size-4" aria-hidden /> : <Check className="size-4" aria-hidden />}
            {action.label}
          </button>
        ) : (
          <span className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-violet-500/10 font-semibold text-violet-200 ring-1 ring-violet-400/20 h-12 text-sm">
            <Bike className="size-4" aria-hidden />
            Awaiting rider pickup
            <Clock3 className="size-3.5 opacity-60" aria-hidden />
          </span>
        )}
        {canCancel(order, role) && (
          <button
            type="button"
            disabled={busy}
            onClick={() => (confirmCancel ? onTransition(order, 'cancelled') : setConfirmCancel(true))}
            title="Cancel order"
            aria-label={confirmCancel ? `Confirm cancelling ${order.order_number}` : `Cancel ${order.order_number}`}
            className={cn(
              'flex items-center justify-center gap-1 rounded-lg h-12 px-3.5 text-sm font-semibold transition disabled:opacity-60',
              confirmCancel ? 'bg-rose-500 text-white' : 'bg-white/5 text-slate-400 hover:bg-rose-500/15 hover:text-rose-300',
            )}
          >
            <X className="size-4" aria-hidden />
            {confirmCancel && 'Cancel?'}
          </button>
        )}
      </footer>
    </article>
  )
}
