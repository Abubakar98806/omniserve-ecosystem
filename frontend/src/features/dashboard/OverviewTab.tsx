import { Award, DollarSign, Flame, Receipt, Store } from 'lucide-react'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { formatMinutes, formatMoney, formatShortDate, formatTimeZone } from '../../lib/format'
import type { AdminTenant, AnalyticsOverview } from '../../lib/types'
import { ChartCard } from './ChartCard'
import { OrdersByDayChart, PeakHoursChart, RevenueTrendChart } from './charts'
import { KpiCard, TrendPill } from './KpiCard'
import { SaasPanel } from './SaasPanel'
import { TeamAccess } from './TeamAccess'
import { VIZ } from './viz'

export function OverviewTab({ analytics, workspaces, onInspect }: { analytics: AnalyticsOverview; workspaces: AdminTenant[]; onInspect: (slug: string) => void }) {
  const isPlatform = analytics.meta.scope === 'platform'
  const currency = analytics.meta.currency ?? 'USD'
  const days = analytics.revenue_by_day
  const { summary, previous, prep_time, active_orders: active } = analytics
  const isToday = analytics.meta.days === 1
  const period = isToday ? 'Today' : `Last ${analytics.meta.days} days`
  const before = isToday ? 'yesterday by this time' : 'the period before'

  return (
    <div className="space-y-6">
      {isPlatform && analytics.saas && <SaasPanel saas={analytics.saas} analytics={analytics} onInspect={onInspect} />}

      {!isPlatform && (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <KpiCard label="Revenue" value={formatMoney(summary.revenue, currency)} trend={<TrendPill current={summary.revenue} previous={previous.revenue} />} footer={`${formatMoney(previous.revenue, currency)} ${before}`} />
            <KpiCard label="Orders" value={summary.orders} trend={<TrendPill current={summary.orders} previous={previous.orders} />} footer={`${summary.cancelled_orders} cancelled (${summary.cancellation_rate}%)`} />
            <KpiCard
              label="Average order"
              value={formatMoney(summary.average_order_value, currency)}
              trend={<TrendPill current={summary.average_order_value} previous={previous.average_order_value} />}
              footer={`${formatMoney(previous.average_order_value, currency)} ${before}`}
            />
            <KpiCard
              label="Average prep time"
              value={formatMinutes(prep_time.average_prep_mins)}
              trend={<TrendPill current={prep_time.average_prep_mins} previous={previous.average_prep_mins} lowerIsBetter />}
              footer={`Placed to completed ${formatMinutes(prep_time.average_fulfilment_mins)}`}
            />
          </div>

          <section aria-label="Open orders" className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-xl border border-slate-200/80 bg-white px-5 py-4 shadow-card">
            <h2 className="text-sm font-semibold text-slate-900">Open right now</h2>
            <dl className="flex flex-wrap gap-x-8 gap-y-2 text-sm">
              {(
                [
                  ['New', active.pending, 'bg-sky-500'],
                  ['Preparing', active.preparing, 'bg-amber-500'],
                  ['Ready', active.ready, 'bg-emerald-500'],
                  ['Out for delivery', active.dispatched, 'bg-violet-500'],
                ] as const
              ).map(([label, count, dot]) => (
                <div key={label} className="flex items-center gap-2">
                  <span className={`size-2 rounded-full ${dot}`} aria-hidden />
                  <dt className="text-slate-600">{label}</dt>
                  <dd className="font-semibold text-slate-900 tabular-nums">{count}</dd>
                </div>
              ))}
            </dl>
          </section>
        </>
      )}

      <div className="grid gap-6 xl:grid-cols-5">
        {/* One day has no trend to draw; its hours take the full width instead. */}
        {!isToday && (
          <div className="xl:col-span-3">
            {isPlatform ? (
              <ChartCard
                title="Orders per day"
                subtitle={`All workspaces · ${period.toLowerCase()} (UTC)`}
                icon={<Receipt className="size-4" />}
                rows={days}
                rowKey={(row) => row.date}
                columns={[
                  { header: 'Day', cell: (row) => formatShortDate(row.date) },
                  { header: 'Orders', cell: (row) => row.orders, align: 'right' },
                ]}
              >
                <OrdersByDayChart data={days} />
              </ChartCard>
            ) : (
              <ChartCard
                title="Revenue"
                subtitle={`${period} · excludes cancelled orders`}
                icon={<DollarSign className="size-4" />}
                rows={days}
                rowKey={(row) => row.date}
                columns={[
                  { header: 'Day', cell: (row) => formatShortDate(row.date) },
                  { header: 'Orders', cell: (row) => row.orders, align: 'right' },
                  { header: 'Revenue', cell: (row) => formatMoney(row.revenue, currency), align: 'right' },
                  { header: `${analytics.meta.days} days earlier`, cell: (row) => formatMoney(row.previous_revenue, currency), align: 'right' },
                ]}
                legend={[
                  { label: period, color: VIZ.series1 },
                  { label: `Previous ${analytics.meta.days} days`, color: VIZ.previous, dashed: true },
                ]}
              >
                <RevenueTrendChart data={days} currency={currency} previousLabel={`${analytics.meta.days} days earlier`} />
              </ChartCard>
            )}
          </div>
        )}
        <div className={isToday ? 'xl:col-span-5' : 'xl:col-span-2'}>
          <ChartCard
            title="Peak hours"
            subtitle={
              analytics.peak_hours.peak_hour === null
                ? 'No orders in this window'
                : `Busiest at ${String(analytics.peak_hours.peak_hour).padStart(2, '0')}:00, ${isPlatform ? 'each workspace’s local time' : formatTimeZone(analytics.meta.timezone)}`
            }
            icon={<Flame className="size-4" />}
            rows={analytics.peak_hours.hours.filter((row) => row.orders > 0)}
            rowKey={(row) => row.hour}
            columns={[
              { header: 'Hour', cell: (row) => row.label },
              { header: 'Orders', cell: (row) => row.orders, align: 'right' },
              ...(isPlatform ? [] : [{ header: 'Revenue', cell: (row: AnalyticsOverview['peak_hours']['hours'][number]) => formatMoney(row.revenue, currency), align: 'right' as const }]),
            ]}
          >
            <PeakHoursChart data={analytics.peak_hours.hours} peakHour={analytics.peak_hours.peak_hour} currency={isPlatform ? null : currency} />
          </ChartCard>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <BranchPerformance analytics={analytics} currency={isPlatform ? null : currency} />
        <TopItems analytics={analytics} currency={isPlatform ? null : currency} />
      </div>

      {isPlatform && <TeamAccess workspaces={workspaces} />}
    </div>
  )
}

function BranchPerformance({ analytics, currency }: { analytics: AnalyticsOverview; currency: string | null }) {
  // The API ranks by revenue, which cannot be compared across currencies.
  const branches = currency ? analytics.branches : analytics.branches.toSorted((a, b) => b.orders - a.orders)
  const values = branches.map((branch) => (currency ? branch.revenue : branch.orders))
  const max = Math.max(1, ...values)
  const total = values.reduce((sum, value) => sum + value, 0)

  return (
    <Card>
      <CardHeader title="Branch performance" subtitle={currency ? 'Revenue by branch' : 'Orders by branch, all workspaces'} icon={<Store className="size-4" />} />
      {branches.length === 0 ? (
        <EmptyState title="No branches" />
      ) : (
        <ul className="space-y-6 p-5">
          {branches.map((branch) => {
            const value = currency ? branch.revenue : branch.orders
            return (
              <li key={branch.branch_id}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="truncate font-medium text-slate-800">{branch.name}</span>
                  <span className="shrink-0 text-slate-600 tabular-nums">
                    <span className="font-semibold text-slate-900">{currency ? formatMoney(branch.revenue, currency) : branch.orders}</span>
                    {currency && <span className="text-slate-500"> · {branch.orders} orders</span>}
                  </span>
                </div>
                <div className="mt-1.5 h-2 rounded-full bg-slate-100" aria-hidden>
                  <div className="h-full rounded-full" style={{ width: `${(value / max) * 100}%`, backgroundColor: VIZ.series1 }} />
                </div>
                {total > 0 && (
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    {Math.round((value / total) * 100)}% of the total
                    {currency && ` · average order ${formatMoney(branch.average_order_value, currency)}`}
                  </p>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </Card>
  )
}

function TopItems({ analytics, currency }: { analytics: AnalyticsOverview; currency: string | null }) {
  return (
    <Card>
      <CardHeader title="Best sellers" subtitle="By quantity sold" icon={<Award className="size-4" />} />
      {analytics.top_items.length === 0 ? (
        <EmptyState title="No sales yet" />
      ) : (
        <ol className="divide-y divide-slate-100">
          {analytics.top_items.map((item, index) => (
            <li key={item.name} className="flex items-center gap-3 px-5 py-3 text-sm">
              <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-slate-100 text-xs font-bold text-slate-600">{index + 1}</span>
              <span className="min-w-0 flex-1 truncate font-medium text-slate-800">{item.name}</span>
              <span className="text-slate-500 tabular-nums">{item.quantity} sold</span>
              {currency && <span className="w-24 text-right font-semibold text-slate-900 tabular-nums">{formatMoney(item.revenue, currency)}</span>}
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
