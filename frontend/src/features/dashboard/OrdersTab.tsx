import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { ClipboardList, Download, Search } from 'lucide-react'
import { useDeferredValue, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Select } from '../../components/ui/Select'
import { Skeleton } from '../../components/ui/Spinner'
import { api, authKey, type AuthContext } from '../../lib/api'
import { formatMoney, formatTimestamp, STATUS_LABELS, TYPE_LABELS } from '../../lib/format'
import { saveFile } from '../../lib/save-file'
import type { OrderStatus } from '../../lib/types'
import { useToast } from '../../state/toast-context'
import { AuditDrawer } from './AuditDrawer'
import { Pager } from './Pager'
import { StatusBadge } from './StatusBadge'

const STATUSES = Object.keys(STATUS_LABELS) as OrderStatus[]

export function OrdersTab({
  auth,
  branchId,
  currencyFor,
  tenantNameFor,
  timeZone,
  refetchInterval,
}: {
  auth: AuthContext
  branchId: number | null
  currencyFor: (tenantId: number) => string
  tenantNameFor: ((tenantId: number) => string) | null
  timeZone?: string
  refetchInterval: number
}) {
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<OrderStatus | ''>('')
  const [page, setPage] = useState(1)
  const [openOrderId, setOpenOrderId] = useState<number | null>(null)
  const deferredSearch = useDeferredValue(search.trim())

  const query = useQuery({
    queryKey: ['orders', authKey(auth), { branchId, status, search: deferredSearch, page }],
    queryFn: () => api.orders(auth, { branch_id: branchId, status, search: deferredSearch, page, per_page: 15 }),
    placeholderData: keepPreviousData,
    refetchInterval,
  })

  const download = useMutation({
    mutationFn: () => api.exportOrders(auth, { branch_id: branchId, status, search: deferredSearch }),
    // A byte order mark makes Excel read the file as UTF-8. The browser drops the one the API sends.
    onSuccess: (csv) => saveFile(`${auth.tenantSlug ?? 'omniserve'}-orders-${new Date().toISOString().slice(0, 10)}.csv`, `\uFEFF${csv}`, 'text/csv;charset=utf-8'),
    onError: (error) => toast({ tone: 'error', title: "Couldn't export the orders", description: error.message }),
  })

  return (
    <Card>
      <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">Orders</h2>
          <p className="text-xs text-slate-500">Open an order to see who changed it, when, and from which IP address.</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <label className="relative">
            <span className="sr-only">Search orders</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              value={search}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
              placeholder="Order # or customer"
              className="h-10 w-56 rounded-lg border border-slate-200/80 bg-white pr-3 pl-9 text-sm shadow-card outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </label>
          <Select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value as OrderStatus | '')
              setPage(1)
            }}
          >
            <option value="">All statuses</option>
            {STATUSES.map((value) => (
              <option key={value} value={value}>
                {STATUS_LABELS[value]}
              </option>
            ))}
          </Select>
          <Button variant="secondary" loading={download.isPending} disabled={!query.data?.meta.total} onClick={() => download.mutate()} icon={<Download className="size-4" aria-hidden />}>
            Export CSV
          </Button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs text-slate-500">
              <th className="px-5 py-2.5 font-medium">Order</th>
              {tenantNameFor && <th className="px-3 py-2.5 font-medium">Workspace</th>}
              <th className="px-3 py-2.5 font-medium">Placed</th>
              <th className="px-3 py-2.5 font-medium">Customer</th>
              <th className="px-3 py-2.5 font-medium">Type</th>
              <th className="px-3 py-2.5 font-medium">Branch</th>
              <th className="px-3 py-2.5 font-medium">Status</th>
              <th className="px-5 py-2.5 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {query.isLoading &&
              Array.from({ length: 6 }, (_, index) => (
                <tr key={index} className="border-b border-slate-100">
                  <td colSpan={8} className="px-5 py-3">
                    <Skeleton className="h-5" />
                  </td>
                </tr>
              ))}
            {query.data?.data.map((order) => (
              <tr
                key={order.id}
                onClick={() => setOpenOrderId(order.id)}
                onKeyDown={(event) => event.key === 'Enter' && setOpenOrderId(order.id)}
                tabIndex={0}
                className="cursor-pointer border-b border-slate-100 transition outline-none last:border-0 hover:bg-brand/[0.04] focus-visible:bg-brand/[0.06]"
              >
                <td className="px-5 py-3 font-semibold whitespace-nowrap text-slate-900 tabular-nums">#{order.order_number}</td>
                {tenantNameFor && <td className="px-3 py-3 text-slate-600">{tenantNameFor(order.tenant_id)}</td>}
                <td className="px-3 py-3 whitespace-nowrap text-slate-600 tabular-nums">{formatTimestamp(order.timeline.placed_at, timeZone)}</td>
                <td className="px-3 py-3 text-slate-800">{order.customer.name}</td>
                <td className="px-3 py-3 text-slate-600">{TYPE_LABELS[order.type]}</td>
                <td className="px-3 py-3 text-slate-600">{order.branch?.name}</td>
                <td className="px-3 py-3">
                  <StatusBadge status={order.status} />
                </td>
                <td className="px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">{formatMoney(order.totals.total, currencyFor(order.tenant_id))}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {query.data && query.data.data.length === 0 && <EmptyState icon={<ClipboardList className="size-5" />} title="No orders match" description="Try another status or search term." />}
        {query.isError && <p className="px-5 py-6 text-sm text-rose-600">{query.error.message}</p>}
      </div>

      <Pager meta={query.data?.meta} onPage={setPage} />

      <AuditDrawer auth={auth} orderId={openOrderId} onClose={() => setOpenOrderId(null)} currency={currencyFor} timeZone={timeZone} />
    </Card>
  )
}
