import { ArrowUpRight } from 'lucide-react'
import { TenantLogo } from '../../components/TenantLogo'
import { Badge } from '../../components/ui/Badge'
import { Card, CardHeader } from '../../components/ui/Card'
import { formatMoney } from '../../lib/format'
import { PLANS } from '../../lib/plans'
import type { AnalyticsOverview, Plan, SubscriptionStatus } from '../../lib/types'
import { KpiCard, TrendPill } from './KpiCard'
import { SUBSCRIPTION_TONE, VIZ } from './viz'

type Saas = NonNullable<AnalyticsOverview['saas']>

const PLAN_COLORS: Record<Plan, string> = { starter: VIZ.series1, pro: VIZ.series2 }

export function SaasPanel({ saas, analytics, onInspect }: { saas: Saas; analytics: AnalyticsOverview; onInspect: (slug: string) => void }) {
  const { summary, previous } = analytics
  const plans = Object.entries(saas.by_plan) as [Plan, number][]
  const statuses = Object.entries(saas.by_subscription_status).filter(([, count]) => count > 0) as [SubscriptionStatus, number][]
  const payingCount = saas.by_subscription_status.active + saas.by_subscription_status.past_due

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          label="Monthly recurring revenue"
          value={formatMoney(saas.mrr, 'USD')}
          footer={`${payingCount} paying · ${saas.by_subscription_status.trialing} in trial`}
        />
        <KpiCard label="Workspaces" value={saas.tenants_total} footer={`${statuses.map(([status, count]) => `${count} ${status.replace('_', ' ')}`).join(' · ')}`} />
        <KpiCard label="Orders" value={summary.orders} trend={<TrendPill current={summary.orders} previous={previous.orders} />} footer={`${summary.completed_orders} completed · ${summary.cancellation_rate}% cancelled`} />
        <KpiCard label="Open right now" value={analytics.active_orders.total} footer="Across every kitchen" />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Plan mix" subtitle="Workspaces per plan" />
          <div className="p-5">
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" role="img" aria-label={plans.map(([plan, count]) => `${plan}: ${count}`).join(', ')}>
              {plans
                .filter(([, count]) => count > 0)
                .map(([plan, count]) => (
                  <span key={plan} style={{ width: `${(count / Math.max(saas.tenants_total, 1)) * 100}%`, backgroundColor: PLAN_COLORS[plan] }} />
                ))}
            </div>
            <ul className="mt-4 space-y-2.5">
              {plans.map(([plan, count]) => (
                <li key={plan} className="flex items-center gap-2.5 text-sm">
                  <span className="size-2.5 rounded-sm" style={{ backgroundColor: PLAN_COLORS[plan] }} aria-hidden />
                  <span className="font-medium text-slate-800 capitalize">{plan}</span>
                  <span className="text-slate-500 tabular-nums">${PLANS.find((option) => option.id === plan)?.price}/mo</span>
                  <span className="ml-auto font-semibold text-slate-900 tabular-nums">{count}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader title="Workspaces" subtitle="Revenue in each workspace's own currency. Select one to open its console." />
          <ul className="divide-y divide-slate-100">
            {saas.tenants.map((tenant) => (
              <li key={tenant.id}>
                <button type="button" onClick={() => onInspect(tenant.slug)} className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition hover:bg-slate-50">
                  <TenantLogo name={tenant.name} logoUrl={tenant.logo_url} color={tenant.primary_color} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-900">{tenant.name}</span>
                      <Badge tone={tenant.plan === 'pro' ? 'violet' : 'slate'} className="capitalize">
                        {tenant.plan}
                      </Badge>
                      <Badge tone={SUBSCRIPTION_TONE[tenant.subscription_status]} className="capitalize">
                        {tenant.subscription_status.replace('_', ' ')}
                      </Badge>
                    </span>
                    <span className="text-xs text-slate-500">{tenant.slug}</span>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold text-slate-900 tabular-nums">{formatMoney(tenant.revenue, tenant.currency)}</span>
                    <span className="block text-xs text-slate-500 tabular-nums">{tenant.orders} orders</span>
                  </span>
                  <ArrowUpRight className="size-4 text-slate-400" aria-hidden />
                </button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  )
}
