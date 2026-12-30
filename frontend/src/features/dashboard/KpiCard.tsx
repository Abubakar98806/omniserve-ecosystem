import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../components/ui/cn'

export function KpiCard({ label, value, trend, footer }: { label: string; value: ReactNode; trend?: ReactNode; footer?: ReactNode }) {
  return (
    <div className="rounded-xl border border-slate-200/80 bg-white p-5 shadow-card">
      <p className="text-sm font-medium text-slate-500">{label}</p>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-display text-[1.75rem] leading-9 font-semibold tracking-tight text-slate-900 tabular-nums">{value}</span>
        {trend}
      </div>
      {footer && <p className="mt-1.5 text-sm text-slate-500 tabular-nums">{footer}</p>}
    </div>
  )
}

/** Change against the previous period of the same length. Direction is an arrow and a sign, not only a colour. */
export function TrendPill({ current, previous, lowerIsBetter = false }: { current: number | null; previous: number | null; lowerIsBetter?: boolean }) {
  if (current === null || !previous) {
    return null
  }

  const change = Math.round(((current - previous) / previous) * 100)
  const good = lowerIsBetter ? change < 0 : change > 0
  const Icon = change === 0 ? Minus : change > 0 ? ArrowUpRight : ArrowDownRight

  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 rounded-full py-0.5 pr-2 pl-1.5 text-xs font-semibold tabular-nums ring-1 ring-inset',
        change === 0 ? 'bg-slate-50 text-slate-600 ring-slate-200' : good ? 'bg-emerald-50 text-emerald-700 ring-emerald-200' : 'bg-rose-50 text-rose-700 ring-rose-200',
      )}
    >
      <Icon className="size-3.5" aria-hidden />
      {change > 0 && '+'}
      {change}%<span className="sr-only"> against the previous period</span>
    </span>
  )
}
