import { cn } from '../../components/ui/cn'
import { formatMoney } from '../../lib/format'
import type { Order } from '../../lib/types'

export function Totals({ totals, currency, taxRate, className }: { totals: Order['totals']; currency: string; taxRate?: number; className?: string }) {
  const rows = [
    ['Subtotal', totals.subtotal],
    ...(totals.tax > 0 ? [[taxRate ? `Tax (${taxRate}%)` : 'Tax', totals.tax] as const] : []),
    ...(totals.delivery_fee > 0 ? [['Delivery', totals.delivery_fee] as const] : []),
  ] as const

  return (
    <dl className={cn('space-y-1 text-sm tabular-nums', className)}>
      {rows.map(([label, amount]) => (
        <div key={label} className="flex justify-between text-slate-600">
          <dt>{label}</dt>
          <dd>{formatMoney(amount, currency)}</dd>
        </div>
      ))}
      <div className="flex justify-between pt-1 text-base font-semibold text-slate-900">
        <dt>Total</dt>
        <dd>{formatMoney(totals.total, currency)}</dd>
      </div>
    </dl>
  )
}
