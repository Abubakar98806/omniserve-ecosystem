import { useQuery } from '@tanstack/react-query'
import { Check, MapPin, Phone, SearchX } from 'lucide-react'
import { Link, useParams } from 'react-router'
import { buttonClass } from '../../components/ui/button-styles'
import { cn } from '../../components/ui/cn'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton } from '../../components/ui/Spinner'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { api, ApiError } from '../../lib/api'
import { formatMoney, formatTime, TYPE_LABELS } from '../../lib/format'
import type { OrderStatus, TrackedOrder } from '../../lib/types'
import { StoreHeader } from './StoreHeader'
import { Totals } from './Totals'

const POLL_MS = 10_000

function headline(order: TrackedOrder): { title: string; body: string } {
  const place = order.branch.name

  switch (order.status) {
    case 'pending':
      return { title: 'Order received', body: `${place} has your order and will start on it shortly.` }
    case 'preparing':
      return { title: 'Your order is being prepared', body: `The kitchen at ${place} is on it.` }
    case 'ready':
      return {
        title: order.type === 'dine_in' ? 'On its way to your table' : order.type === 'pickup' ? 'Ready for pickup' : 'Packed and waiting for a rider',
        body: order.type === 'pickup' ? `Collect it from ${place} and give your order number.` : order.type === 'dine_in' ? `Table ${order.table_number}.` : 'A rider will collect it from the restaurant.',
      }
    case 'dispatched':
      return { title: 'Out for delivery', body: `Heading to ${order.delivery_address}.` }
    case 'delivered':
      return { title: order.type === 'delivery' ? 'Delivered' : order.type === 'pickup' ? 'Collected' : 'Served', body: 'Enjoy your meal.' }
    case 'cancelled':
      return { title: 'Order cancelled', body: `Contact ${place} if you have questions about it.` }
  }
}

function steps(order: TrackedOrder): { status: OrderStatus; label: string; at: string | null }[] {
  const { timeline } = order

  return [
    { status: 'pending', label: 'Received', at: timeline.placed_at },
    { status: 'preparing', label: 'Preparing', at: timeline.preparing_started_at },
    { status: 'ready', label: 'Ready', at: timeline.ready_at },
    ...(order.type === 'delivery' ? [{ status: 'dispatched' as const, label: 'On its way', at: timeline.dispatched_at }] : []),
    { status: 'delivered', label: order.type === 'delivery' ? 'Delivered' : order.type === 'pickup' ? 'Collected' : 'Served', at: timeline.delivered_at },
  ]
}

/** Confirmation and live status of one order. The unguessable token in the URL is the only key to it. */
export default function OrderStatusPage() {
  const { slug = '', token = '' } = useParams()
  const store = useQuery({ queryKey: ['storefront', slug], queryFn: () => api.storefrontMenu(slug), staleTime: 60_000 })
  const tracked = useQuery({
    queryKey: ['storefront', slug, 'order', token],
    queryFn: () => api.trackOrder(slug, token),
    refetchInterval: (query) => (query.state.data?.data.is_final || (query.state.error instanceof ApiError && query.state.error.status === 404) ? false : POLL_MS),
  })
  const tenant = store.data?.tenant ?? null
  const order = tracked.data?.data

  useBrandTheme(tenant?.branding.primary_color, order ? `Order #${order.order_number}` : 'Your order')

  if (tracked.isError && !order) {
    const missing = tracked.error instanceof ApiError && tracked.error.status === 404

    return (
      <div className="min-h-app">
        <StoreHeader tenant={tenant} />
        <EmptyState
          icon={<SearchX className="size-5" />}
          title={missing ? "We can't find that order" : "We can't load your order"}
          description={missing ? 'Check that you opened the full link.' : tracked.error.message}
          action={
            <Link to={`/store/${slug}`} className={buttonClass('primary')}>
              Back to the menu
            </Link>
          }
          className="mt-24"
        />
      </div>
    )
  }

  return (
    <div className="min-h-app">
      <StoreHeader tenant={tenant} />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6 sm:py-12">
        {!order || !store.data ? (
          <div className="space-y-4">
            <Skeleton className="h-20 rounded-xl" />
            <Skeleton className="h-28 rounded-xl" />
            <Skeleton className="h-64 rounded-xl" />
          </div>
        ) : (
          <OrderStatusView order={order} currency={store.data.tenant.currency} taxRate={store.data.tenant.tax_rate} timeZone={store.data.tenant.timezone} slug={slug} stale={tracked.isError} />
        )}
      </main>
    </div>
  )
}

function OrderStatusView({ order, currency, taxRate, timeZone, slug, stale }: { order: TrackedOrder; currency: string; taxRate: number; timeZone: string; slug: string; stale: boolean }) {
  const { title, body } = headline(order)
  const progress = steps(order)
  const currentIndex = progress.findIndex((step) => step.status === order.status)
  const cancelled = order.status === 'cancelled'
  const inKitchen = order.status === 'pending' || order.status === 'preparing'
  const readyAt = new Date(Date.parse(order.timeline.placed_at) + order.estimated_prep_mins * 60_000).toISOString()
  const money = (amount: number) => formatMoney(amount, currency)

  return (
    <>
      <p className="text-sm font-medium text-slate-500 tabular-nums">Order #{order.order_number}</p>
      <div aria-live="polite">
        <h1 className="mt-1 text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl">{title}</h1>
        <p className="mt-2 text-slate-600">{body}</p>
      </div>
      {inKitchen && (
        <p className="mt-4 text-sm text-slate-600">
          Estimated ready at <span className="font-semibold text-slate-900 tabular-nums">{formatTime(readyAt, timeZone)}</span>
        </p>
      )}
      {stale && <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">We've lost the connection. This page updates again as soon as it's back.</p>}

      {!cancelled && (
        <ol className="mt-8 flex" aria-label="Progress">
          {progress.map((step, index) => {
            const done = index <= currentIndex

            return (
              <li key={step.status} aria-current={index === currentIndex ? 'step' : undefined} className="relative flex-1 text-center">
                {index > 0 && <span className={cn('absolute top-3.5 right-1/2 h-0.5 w-full', done ? 'bg-brand' : 'bg-slate-200')} aria-hidden />}
                <span
                  className={cn(
                    'relative z-10 mx-auto grid size-7 place-items-center rounded-full border-2 transition-colors',
                    done ? 'border-brand bg-brand text-brand-contrast' : 'border-slate-200 bg-white',
                    index === currentIndex && !order.is_final && 'ring-4 ring-brand/20',
                  )}
                >
                  {done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                </span>
                <span className={cn('mt-2 block text-xs font-medium sm:text-sm', done ? 'text-slate-900' : 'text-slate-500')}>{step.label}</span>
                {done && step.at && <span className="block text-xs text-slate-500 tabular-nums">{formatTime(step.at, timeZone)}</span>}
              </li>
            )
          })}
        </ol>
      )}

      <section aria-label="Order details" className="mt-10 rounded-xl border border-slate-200/80 bg-white shadow-card">
        <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Your order</h2>
          <span className="text-sm text-slate-500">
            {TYPE_LABELS[order.type]}
            {order.table_number && ` · Table ${order.table_number}`}
          </span>
        </header>
        <ul className="divide-y divide-slate-100 px-5">
          {order.items.map((item, index) => (
            <li key={index} className="flex gap-3 py-3 text-sm">
              <span className="font-semibold text-slate-900 tabular-nums">{item.quantity}×</span>
              <span className="min-w-0 flex-1">
                <span className="font-medium text-slate-900">{item.name}</span>
                {item.modifiers.length > 0 && <span className="block text-slate-500">{item.modifiers.join(', ')}</span>}
                {item.notes && <span className="block text-slate-500">“{item.notes}”</span>}
              </span>
              <span className="text-slate-900 tabular-nums">{money(item.line_total)}</span>
            </li>
          ))}
        </ul>
        <Totals totals={order.totals} currency={currency} taxRate={taxRate} className="border-t border-slate-100 px-5 py-4" />
      </section>

      <section aria-label="Restaurant" className="mt-4 rounded-xl border border-slate-200/80 bg-white p-5 text-sm shadow-card">
        <h2 className="text-base font-semibold text-slate-900">{order.branch.name}</h2>
        {order.branch.address && (
          <p className="mt-2 flex items-start gap-2 text-slate-600">
            <MapPin className="mt-0.5 size-4 shrink-0 text-slate-400" aria-hidden />
            {order.branch.address}
          </p>
        )}
        {order.branch.phone && (
          <a href={`tel:${order.branch.phone.replace(/[^+\d]/g, '')}`} className="mt-1.5 flex w-fit items-center gap-2 text-slate-600 tabular-nums hover:text-slate-900">
            <Phone className="size-4 shrink-0 text-slate-400" aria-hidden />
            {order.branch.phone}
          </a>
        )}
      </section>

      <Link to={`/store/${slug}`} className={buttonClass('secondary', 'lg', 'mt-6 w-full')}>
        {order.is_final ? 'Order again' : 'Back to the menu'}
      </Link>
    </>
  )
}
