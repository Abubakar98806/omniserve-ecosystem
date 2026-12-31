import { useQuery } from '@tanstack/react-query'
import { Bike, Globe, MapPin, Phone, Printer, User as UserIcon } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Drawer } from '../../components/ui/Drawer'
import { Skeleton } from '../../components/ui/Spinner'
import { api, authKey, type AuthContext } from '../../lib/api'
import { formatMoney, formatTimestamp, formatTimeZone, STATUS_LABELS, TYPE_LABELS } from '../../lib/format'
import { ROLE_TITLES } from '../../lib/roles'
import { Receipt } from './Receipt'
import { StatusBadge } from './StatusBadge'

/** Order Audit Log: GET /api/orders/{id} with every order_status_logs row (time, user, IP). */
export function AuditDrawer({
  auth,
  orderId,
  onClose,
  currency,
  timeZone,
}: {
  auth: AuthContext
  orderId: number | null
  onClose: () => void
  currency: (tenantId: number) => string
  timeZone?: string
}) {
  const query = useQuery({
    queryKey: ['order', authKey(auth), orderId],
    queryFn: () => api.order(auth, orderId!),
    enabled: orderId !== null,
  })
  const order = query.data?.data
  const money = (amount: number) => (order ? formatMoney(amount, currency(order.tenant_id)) : '')

  return (
    <Drawer
      open={orderId !== null}
      onClose={onClose}
      label="Order audit log"
      title={order ? `Order #${order.order_number}` : 'Order audit log'}
      subtitle={
        order && (
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={order.status} /> {TYPE_LABELS[order.type]} · {order.branch?.name}
          </span>
        )
      }
    >
      {query.isError && <p className="p-6 text-sm text-rose-600">{query.error.message}</p>}
      {!order && !query.isError && (
        <div className="space-y-3 p-6">
          <Skeleton className="h-6 w-2/3" />
          <Skeleton className="h-24" />
          <Skeleton className="h-40" />
        </div>
      )}
      {order && (
        <div className="space-y-6 p-6">
          <section className="grid gap-3 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
            <Detail icon={<UserIcon className="size-4" />} label="Customer" value={order.customer.name} />
            <Detail icon={<Phone className="size-4" />} label="Phone" value={order.customer.phone ?? '—'} />
            {order.delivery_address && <Detail icon={<MapPin className="size-4" />} label="Deliver to" value={order.delivery_address} />}
            {order.rider && <Detail icon={<Bike className="size-4" />} label="Rider" value={order.rider.name} />}
            {order.table_number && <Detail icon={<MapPin className="size-4" />} label="Table" value={order.table_number} />}
          </section>

          <section>
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-sm font-semibold text-slate-900">Items</h3>
              <Button variant="secondary" size="sm" onClick={() => window.print()} icon={<Printer className="size-3.5" aria-hidden />}>
                Print receipt
              </Button>
            </div>
            <ul className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200/80">
              {(order.items ?? []).map((item) => (
                <li key={item.id} className="flex gap-3 px-4 py-3 text-sm">
                  <span className="font-semibold text-slate-900">{item.quantity}×</span>
                  <span className="min-w-0 flex-1">
                    <span className="font-medium text-slate-800">{item.name}</span>
                    {item.modifiers.length > 0 && (
                      <span className="block text-xs text-slate-500">
                        {item.modifiers.map((modifier) => `${modifier.option}${modifier.price ? ` (+${money(modifier.price)})` : ''}`).join(', ')}
                      </span>
                    )}
                  </span>
                  <span className="text-slate-900 tabular-nums">{money(item.line_total)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 text-sm">
              <Row label="Subtotal" value={money(order.totals.subtotal)} />
              <Row label="Tax" value={money(order.totals.tax)} />
              {order.totals.delivery_fee > 0 && <Row label="Delivery" value={money(order.totals.delivery_fee)} />}
              <Row label="Total" value={money(order.totals.total)} strong />
            </dl>
          </section>

          <section>
            <h3 className="text-sm font-semibold text-slate-900">Status history</h3>
            <p className="mt-1 text-xs text-slate-500">{formatTimeZone(timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)}</p>
            <ol className="relative mt-4 space-y-5 border-l-2 border-slate-200/80 pl-6">
              {(order.status_logs ?? []).map((log) => (
                <li key={log.id} className="relative">
                  <span className="absolute top-1 -left-[31px] grid size-4 place-items-center rounded-full bg-white ring-2 ring-brand">
                    <span className="size-1.5 rounded-full bg-brand" />
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {log.from && <span className="text-sm text-slate-400">{STATUS_LABELS[log.from]} →</span>}
                    <StatusBadge status={log.to} />
                  </div>
                  <p className="mt-1 text-xs text-slate-700 tabular-nums" title={log.at}>
                    {formatTimestamp(log.at, timeZone)}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <UserIcon className="size-3.5" aria-hidden />
                      {log.user ? `${log.user.name} (${ROLE_TITLES[log.user.role]})` : 'Customer (storefront)'}
                    </span>
                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Globe className="size-3.5" aria-hidden />
                      {log.ip_address ?? 'IP not recorded'}
                    </span>
                  </div>
                  {log.impersonator && <p className="mt-1 text-xs text-amber-700">Impersonated by {log.impersonator.name}</p>}
                  {log.note && <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 text-xs text-slate-600">{log.note}</p>}
                </li>
              ))}
            </ol>
          </section>
          <Receipt order={order} money={money} timeZone={timeZone} />
        </div>
      )}
    </Drawer>
  )
}

function Detail({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-2">
      <span className="mt-0.5 text-slate-400">{icon}</span>
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <p className="font-medium break-words text-slate-800">{value}</p>
      </div>
    </div>
  )
}

function Row({ label, value, strong = false }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={strong ? 'flex justify-between border-t border-slate-200/80 pt-2 font-semibold text-slate-900' : 'flex justify-between text-slate-600'}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  )
}
