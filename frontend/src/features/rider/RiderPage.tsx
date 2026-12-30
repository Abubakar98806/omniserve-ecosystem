import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bike, Check, MapPin, Navigation, Phone, ServerCrash, Store } from 'lucide-react'
import type { ReactNode } from 'react'
import { StreamIndicator } from '../../components/StreamIndicator'
import { WorkHeader } from '../../components/WorkHeader'
import { Button } from '../../components/ui/Button'
import { buttonClass } from '../../components/ui/button-styles'
import { cn } from '../../components/ui/cn'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton } from '../../components/ui/Spinner'
import { useActiveTenant } from '../../hooks/useActiveTenant'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { useNow } from '../../hooks/useNow'
import { useOrderStream } from '../../hooks/useOrderStream'
import { api, ApiError, authKey } from '../../lib/api'
import { formatClock, formatMoney, pluralize } from '../../lib/format'
import type { Order } from '../../lib/types'
import { useSession } from '../../state/session-context'
import { useToast } from '../../state/toast-context'

/** Rider queue: collect ready deliveries at the counter, hand them over at the door. */
export default function RiderPage() {
  const { session, auth } = useSession()
  const { tenant, realtime } = useActiveTenant()
  const queryClient = useQueryClient()
  const toast = useToast()
  const now = useNow(1000)
  const queryKey = ['rider', authKey(auth)]
  const refresh = () => void queryClient.invalidateQueries({ queryKey: ['rider'] })
  const stream = useOrderStream({ auth, tenantId: tenant?.id ?? session?.tenant?.id, realtime, onEvent: refresh })

  useBrandTheme(tenant?.branding.primary_color, tenant ? `Deliveries · ${tenant.name}` : 'Deliveries')

  const queue = useQuery({
    queryKey,
    enabled: Boolean(auth),
    refetchInterval: Math.max(stream.refetchInterval, 10_000),
    queryFn: async () => {
      const response = await api.riderOrders(auth!)

      return { ...response, skewMs: Date.parse(response.meta.server_time) - Date.now() }
    },
  })

  const move = useMutation({
    mutationFn: ({ order, status }: { order: Order; status: 'dispatched' | 'delivered' }) => api.updateOrderStatus(auth!, order.id, { status }),
    onSuccess: (_result, { order, status }) => toast({ tone: 'success', title: status === 'dispatched' ? `#${order.order_number} picked up` : `#${order.order_number} delivered` }),
    onError: (error, { order }) => toast({ tone: 'error', title: `Couldn't update #${order.order_number}`, description: error instanceof ApiError ? error.message : undefined }),
    onSettled: () => queryClient.invalidateQueries({ queryKey }),
  })

  const elapsed = (iso: string | null) => (iso && queue.data ? formatClock((now + queue.data.skewMs - Date.parse(iso)) / 1000) : '–')
  const currency = tenant?.currency ?? session?.tenant?.currency
  const busyId = move.isPending ? move.variables.order.id : null

  return (
    <div className="min-h-app">
      <WorkHeader tenant={tenant} title="Deliveries">
        <StreamIndicator mode={stream.mode} />
      </WorkHeader>

      <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {queue.isError && !queue.data ? (
          <EmptyState icon={<ServerCrash className="size-5" />} title="Couldn't load your deliveries" description={queue.error.message} action={<Button onClick={() => void queue.refetch()}>Try again</Button>} className="mt-16" />
        ) : (
          <>
            <dl className="grid grid-cols-3 divide-x divide-slate-200/80 rounded-xl border border-slate-200/80 bg-white shadow-card">
              {[
                ['On the road', queue.data?.meta.assigned_count],
                ['Ready to collect', queue.data?.meta.available_count],
                ['Delivered today', queue.data?.meta.delivered_today],
              ].map(([label, value]) => (
                <div key={label} className="px-4 py-3 sm:px-6 sm:py-4">
                  <dt className="text-xs text-slate-500 sm:text-sm">{label}</dt>
                  <dd className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{value ?? '–'}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-8 grid gap-8 lg:grid-cols-2">
              <Queue title="Your deliveries" orders={queue.data?.data.assigned} empty="Nothing on the road. Collect an order to start.">
                {(order) => (
                  <DeliveryCard
                    order={order}
                    currency={currency}
                    timer={elapsed(order.timeline.dispatched_at)}
                    timerLabel="since pickup"
                    action={
                      <Button variant="brand" size="lg" className="w-full" loading={busyId === order.id} icon={<Check className="size-5" aria-hidden />} onClick={() => move.mutate({ order, status: 'delivered' })}>
                        Mark delivered
                      </Button>
                    }
                    enRoute
                  />
                )}
              </Queue>
              <Queue title="Ready to collect" orders={queue.data?.data.available} empty="No orders waiting at the counter.">
                {(order) => (
                  <DeliveryCard
                    order={order}
                    currency={currency}
                    timer={elapsed(order.timeline.ready_at)}
                    timerLabel="waiting"
                    action={
                      <Button size="lg" className="w-full" loading={busyId === order.id} icon={<Bike className="size-5" aria-hidden />} onClick={() => move.mutate({ order, status: 'dispatched' })}>
                        Pick up
                      </Button>
                    }
                  />
                )}
              </Queue>
            </div>
          </>
        )}
      </main>
    </div>
  )
}

function Queue({ title, orders, empty, children }: { title: string; orders: Order[] | undefined; empty: string; children: (order: Order) => ReactNode }) {
  return (
    <section aria-label={title}>
      <h2 className="text-base font-semibold text-slate-900">{title}</h2>
      {!orders ? (
        <Skeleton className="mt-3 h-56 rounded-xl" />
      ) : orders.length === 0 ? (
        <p className="mt-3 rounded-xl border border-dashed border-slate-300 px-5 py-10 text-center text-sm text-slate-500">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-4">
          {orders.map((order) => (
            <li key={order.id}>{children(order)}</li>
          ))}
        </ul>
      )}
    </section>
  )
}

function DeliveryCard({ order, currency, timer, timerLabel, action, enRoute = false }: { order: Order; currency?: string; timer: string; timerLabel: string; action: ReactNode; enRoute?: boolean }) {
  const items = (order.items ?? []).reduce((sum, item) => sum + item.quantity, 0)

  return (
    <article aria-label={`Order ${order.order_number}`} className={cn('rounded-xl border bg-white p-5 shadow-card', enRoute ? 'border-brand/40' : 'border-slate-200/80')}>
      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-slate-900 tabular-nums">#{order.order_number}</h3>
          <p className="text-sm text-slate-600 tabular-nums">
            {order.customer.name} · {pluralize(items, 'item')} · {formatMoney(order.totals.total, currency)}
          </p>
        </div>
        <p className="shrink-0 text-right">
          <span className="block text-lg font-semibold text-slate-900 tabular-nums">{timer}</span>
          <span className="block text-xs text-slate-500">{timerLabel}</span>
        </p>
      </header>

      <ul className="mt-4 space-y-2 text-sm text-slate-700">
        <li className="flex gap-2.5">
          <Store className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
          <span>
            {order.branch?.name}
            {order.branch?.address && <span className="block text-slate-500">{order.branch.address}</span>}
          </span>
        </li>
        <li className="flex gap-2.5">
          <MapPin className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <span className="font-medium text-slate-900">{order.delivery_address ?? 'No address given'}</span>
        </li>
      </ul>
      {order.notes && <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">{order.notes}</p>}

      <div className="mt-4 grid grid-cols-2 gap-2">
        {order.delivery_address && (
          <a href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(order.delivery_address)}`} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>
            <Navigation className="size-4" aria-hidden /> Directions
          </a>
        )}
        {order.customer.phone && (
          <a href={`tel:${order.customer.phone.replace(/[^+\d]/g, '')}`} className={buttonClass('secondary')}>
            <Phone className="size-4" aria-hidden /> Call
          </a>
        )}
      </div>
      <div className="mt-2">{action}</div>
    </article>
  )
}
