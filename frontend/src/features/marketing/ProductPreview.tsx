import { Check, Flame, Minus, Plus, ShoppingBag } from 'lucide-react'
import { useState } from 'react'
import { cn } from '../../components/ui/cn'
import { useNow } from '../../hooks/useNow'
import { formatClock, formatMoney } from '../../lib/format'
import type { StorefrontMenu } from '../../lib/types'

type Stage = 'new' | 'cooking' | 'ready'

interface Ticket {
  id: number
  number: string
  customer: string
  lines: { name: string; quantity: number }[]
  stage: Stage
  since: number
}

const MENU = [
  { name: 'Lab Classic Smash', price: 11.5 },
  { name: 'Truffle Parmesan Fries', price: 6.5 },
  { name: 'Oreo Cookie Shake', price: 6.9 },
]

const STAGES: { id: Stage; title: string; dot: string; action: string }[] = [
  { id: 'new', title: 'New', dot: 'bg-sky-400', action: 'Start cooking' },
  { id: 'cooking', title: 'Preparing', dot: 'bg-amber-400', action: 'Mark ready' },
  { id: 'ready', title: 'Ready', dot: 'bg-emerald-400', action: 'Picked up' },
]

function sampleTickets(): Ticket[] {
  const now = Date.now()

  return [
    { id: 1, number: 'BL-7K2M', customer: 'Olivia Bennett', lines: [{ name: 'Bacon Stack Double', quantity: 2 }, { name: 'Skinny Fries', quantity: 1 }], stage: 'new', since: now - 48_000 },
    { id: 4, number: 'BL-8RVW', customer: 'Priya Sharma', lines: [{ name: 'Triple Cheese Melt', quantity: 1 }], stage: 'new', since: now - 171_000 },
    { id: 2, number: 'BL-Q9XD', customer: 'Noah Patel', lines: [{ name: 'Buffalo Wings (8 pc)', quantity: 1 }, { name: 'House Pink Lemonade', quantity: 2 }], stage: 'cooking', since: now - 312_000 },
    { id: 5, number: 'BL-3JNP', customer: 'Mateo Alvarez', lines: [{ name: 'Lab Combo Meal', quantity: 2 }], stage: 'cooking', since: now - 436_000 },
    { id: 3, number: 'BL-4HTC', customer: 'Isla Murphy', lines: [{ name: 'Lab Power Bowl', quantity: 1 }], stage: 'ready', since: now - 95_000 },
  ]
}

/** Self-contained miniature of the product: order on the left, cook it on the right. Sample data, no API calls. */
export function ProductPreview({ menu }: { menu?: StorefrontMenu }) {
  const now = useNow(1000)
  const [tickets, setTickets] = useState(sampleTickets)
  const [cart, setCart] = useState<number[]>([1, 0, 0])
  const [placed, setPlaced] = useState(0)
  const [revenue, setRevenue] = useState(1284.5)

  const images = new Map(menu?.categories.flatMap((category) => category.items.map((item) => [item.name, item.image_url] as const)))
  const total = MENU.reduce((sum, item, index) => sum + item.price * cart[index], 0)

  const change = (index: number, delta: number) => setCart((current) => current.map((quantity, i) => (i === index ? Math.min(9, Math.max(0, quantity + delta)) : quantity)))

  const place = () => {
    const lines = MENU.flatMap((item, index) => (cart[index] > 0 ? [{ name: item.name, quantity: cart[index] }] : []))
    const id = 6 + placed
    setTickets((current) => [{ id, number: `BL-YOU${placed + 1}`, customer: 'You', lines, stage: 'new', since: Date.now() }, ...current])
    setPlaced(placed + 1)
    setRevenue((current) => current + total)
    setCart([0, 0, 0])
  }

  const advance = (ticket: Ticket) =>
    setTickets((current) =>
      ticket.stage === 'ready'
        ? current.filter((candidate) => candidate.id !== ticket.id)
        : current.map((candidate) => (candidate.id === ticket.id ? { ...candidate, stage: ticket.stage === 'new' ? 'cooking' : 'ready', since: Date.now() } : candidate)),
    )

  return (
    <figure>
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgb(15_23_42/0.05),0_32px_64px_-24px_rgb(15_23_42/0.28)]">
        <dl className="grid grid-cols-3 divide-x divide-slate-200/80 border-b border-slate-200/80">
          {[
            ['Revenue today', formatMoney(revenue, 'USD')],
            ['Open orders', String(tickets.length)],
            ['Avg prep time', '9.4 min'],
          ].map(([label, value]) => (
            <div key={label} className="px-3 py-3 sm:px-5 sm:py-4">
              <dt className="text-xs text-slate-500">{label}</dt>
              <dd className="mt-0.5 text-base font-semibold tracking-tight text-slate-900 tabular-nums sm:text-xl">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="lg:grid lg:grid-cols-[300px_minmax(0,1fr)]">
          <section aria-label="Sample storefront" className="flex flex-col border-b border-slate-200/80 p-4 lg:border-r lg:border-b-0">
            <h3 className="text-sm font-semibold text-slate-900">Burger Lab storefront</h3>
            <ul className="mt-3 divide-y divide-slate-100">
              {MENU.map((item, index) => {
                const image = images.get(item.name)
                return (
                  <li key={item.name} className="flex items-center gap-3 py-2.5">
                    {image ? <img src={image.replace('w=800', 'w=160')} alt="" className="size-11 shrink-0 rounded-lg bg-slate-100 object-cover" /> : <span className="size-11 shrink-0 rounded-lg bg-slate-100" />}
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-tight font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">{formatMoney(item.price, 'USD')}</p>
                    </div>
                    <div className="flex items-center">
                      {cart[index] > 0 && (
                        <>
                          <button type="button" onClick={() => change(index, -1)} aria-label={`Remove one ${item.name}`} className="grid size-8 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100">
                            <Minus className="size-3.5" />
                          </button>
                          <span className="w-4 text-center text-sm font-semibold tabular-nums">{cart[index]}</span>
                        </>
                      )}
                      <button type="button" onClick={() => change(index, 1)} aria-label={`Add one ${item.name}`} className="grid size-8 place-items-center rounded-lg text-slate-700 transition-colors hover:bg-slate-100">
                        <Plus className="size-3.5" />
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
            <button
              type="button"
              disabled={total === 0}
              onClick={place}
              className="mt-4 flex h-11 items-center justify-between rounded-lg bg-[#c92f3c] px-4 text-sm font-semibold text-white transition active:scale-[0.98] enabled:hover:bg-[#b32834] disabled:bg-slate-100 disabled:text-slate-500 lg:mt-auto"
            >
              <span>{total === 0 ? 'Add an item to order' : 'Place order'}</span>
              {total > 0 && <span className="tabular-nums">{formatMoney(total, 'USD')}</span>}
            </button>
          </section>

          <section aria-label="Sample kitchen display" className="bg-night p-3 sm:p-4">
            <div className="scrollbar-thin flex snap-x gap-3 overflow-x-auto md:grid md:grid-cols-3 lg:h-[380px]">
              {STAGES.map((stage) => {
                const column = tickets.filter((ticket) => ticket.stage === stage.id)
                return (
                  <div key={stage.id} className="flex w-60 shrink-0 snap-start flex-col rounded-xl border border-white/10 bg-white/[0.03] md:w-auto md:min-w-0 lg:min-h-0">
                    <h3 className="flex items-center gap-2 px-3 py-2.5 text-sm font-semibold text-white">
                      <span className={cn('size-2 rounded-full', stage.dot)} aria-hidden />
                      {stage.title}
                      <span className="ml-auto text-slate-400 tabular-nums">{column.length}</span>
                    </h3>
                    <div className="scrollbar-thin min-h-0 flex-1 space-y-2.5 overflow-y-auto px-2 pb-2">
                      {column.length === 0 && (
                        <p className="flex h-24 items-center justify-center gap-2 text-xs text-slate-500">
                          <ShoppingBag className="size-3.5" aria-hidden /> No tickets
                        </p>
                      )}
                      {column.map((ticket) => (
                        <article key={ticket.id} className="animate-ticket-in rounded-lg border border-white/10 bg-night-raised p-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-xs font-bold text-white">#{ticket.number}</p>
                            <p className="text-sm font-bold text-emerald-300 tabular-nums">{formatClock((now - ticket.since) / 1000)}</p>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">{ticket.customer}</p>
                          <ul className="mt-2 space-y-1 text-[13px] text-slate-200">
                            {ticket.lines.map((line) => (
                              <li key={line.name} className="flex gap-2">
                                <span className="text-slate-400 tabular-nums">{line.quantity}×</span> {line.name}
                              </li>
                            ))}
                          </ul>
                          <button
                            type="button"
                            onClick={() => advance(ticket)}
                            className={cn(
                              'mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-md text-xs font-semibold transition active:scale-[0.98]',
                              stage.id === 'new' ? 'bg-amber-400 text-amber-950 hover:bg-amber-300' : stage.id === 'cooking' ? 'bg-emerald-400 text-emerald-950 hover:bg-emerald-300' : 'bg-white/10 text-white hover:bg-white/15',
                            )}
                          >
                            {stage.id === 'new' ? <Flame className="size-3.5" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
                            {stage.action}
                          </button>
                        </article>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        </div>
      </div>
      <figcaption className="mt-4 text-center text-sm text-slate-500">Place an order on the left, then cook it on the right. Figures are examples.</figcaption>
    </figure>
  )
}
