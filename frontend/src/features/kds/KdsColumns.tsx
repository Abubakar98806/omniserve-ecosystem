import { CookingPot } from 'lucide-react'
import { cn } from '../../components/ui/cn'
import { useNow } from '../../hooks/useNow'
import type { Order, OrderStatus, Role } from '../../lib/types'
import { KDS_COLUMNS } from './kds-utils'
import { OrderTicket } from './OrderTicket'
import type { KdsData } from './useKdsBoard'

interface Props {
  data: KdsData
  timeZone?: string
  role: Role
  busyIds: Set<number>
  onTransition: (order: Order, status: OrderStatus) => void
}

export function KdsColumns({ data, timeZone, role, busyIds, onTransition }: Props) {
  const now = useNow(1000)

  return (
    <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 md:grid-cols-3 md:gap-4">
      {KDS_COLUMNS.map((column) => {
        const orders = data.data[column.status]

        return (
          <section
            key={column.status}
            aria-label={column.title}
            className="flex min-h-0 flex-col rounded-xl border border-white/10 bg-white/[0.03]"
          >
            <header className="flex items-center justify-between gap-2 border-b border-white/5 px-4 py-3">
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 text-[15px] font-semibold text-white">
                  <span className={cn('size-2 rounded-full', column.dot)} aria-hidden />
                  {column.title}
                </h2>
                <p className="mt-0.5 text-xs text-slate-400">{column.subtitle}</p>
              </div>
              <span className="grid min-w-8 place-items-center rounded-md bg-white/10 px-2 py-0.5 text-sm font-semibold text-white tabular-nums">{orders.length}</span>
            </header>
            <div className="scrollbar-thin flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-3">
              {orders.length === 0 ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-2 py-10 text-center text-slate-500">
                  <CookingPot className="size-8" aria-hidden />
                  <p className="text-sm font-medium">No tickets</p>
                </div>
              ) : (
                orders.map((order) => (
                  <OrderTicket
                    key={order.id}
                    order={order}
                    now={now}
                    skewMs={data.skewMs}
                    timeZone={timeZone}
                    role={role}
                    busy={busyIds.has(order.id)}
                    onTransition={onTransition}
                  />
                ))
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
