import { useMutation, useQuery } from '@tanstack/react-query'
import { Bike, Flame, MapPin, Phone, Plus, Search, SearchX, ShoppingBag, Store, Utensils } from 'lucide-react'
import { useReducer, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { cn } from '../../components/ui/cn'
import { Drawer } from '../../components/ui/Drawer'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { Select } from '../../components/ui/Select'
import { Skeleton } from '../../components/ui/Spinner'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { api, ApiError } from '../../lib/api'
import { formatMoney, pluralize, TYPE_LABELS } from '../../lib/format'
import type { MenuItem, OrderType, StorefrontMenu } from '../../lib/types'
import { CartPanel } from './CartPanel'
import { cartReducer, EMPTY_CUSTOMER, estimateTotals } from './cart'
import { ItemModal } from './ItemModal'
import { StoreHeader } from './StoreHeader'

const ORDER_TYPES: { type: OrderType; icon: ReactNode }[] = [
  { type: 'pickup', icon: <ShoppingBag className="size-4" /> },
  { type: 'delivery', icon: <Bike className="size-4" /> },
  { type: 'dine_in', icon: <Utensils className="size-4" /> },
]

export default function StorefrontPage() {
  const { slug = '' } = useParams()
  const menu = useQuery({ queryKey: ['storefront', slug], queryFn: () => api.storefrontMenu(slug), enabled: Boolean(slug), staleTime: 30_000 })
  const tenant = menu.data?.tenant ?? null

  useBrandTheme(tenant?.branding.primary_color, tenant ? `${tenant.name} · Order online` : 'Order online')

  if (menu.isError) {
    const missing = menu.error instanceof ApiError && menu.error.status === 404

    return (
      <div className="min-h-app">
        <StoreHeader tenant={null} />
        <EmptyState
          icon={<Store className="size-6" />}
          title={missing ? "We can't find that restaurant" : 'Online ordering is unavailable'}
          description={missing ? 'Check the link and try again.' : menu.error.message}
          action={
            <Link to="/" className="text-sm font-semibold text-brand hover:underline">
              Go to OmniServe
            </Link>
          }
          className="mt-24"
        />
      </div>
    )
  }

  if (!menu.data) {
    return (
      <div className="min-h-app">
        <StoreHeader tenant={null} />
        <div className="mx-auto max-w-7xl space-y-4 p-6">
          <Skeleton className="h-52 rounded-xl" />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-64 rounded-xl" />
            ))}
          </div>
        </div>
      </div>
    )
  }

  return <Storefront key={slug} menu={menu.data} />
}

function Storefront({ menu }: { menu: StorefrontMenu }) {
  const { tenant, branches, categories } = menu
  const navigate = useNavigate()
  const [lines, dispatch] = useReducer(cartReducer, [])
  const [orderType, setOrderType] = useState<OrderType>('pickup')
  const [branchChoice, setBranchChoice] = useState<number | null>(null)
  const [activeItem, setActiveItem] = useState<MenuItem | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [customer, setCustomer] = useState(EMPTY_CUSTOMER)
  const [search, setSearch] = useState('')

  const branchId = branchChoice ?? branches[0]?.id ?? null
  const branch = branches.find((candidate) => candidate.id === branchId)
  const itemCount = lines.reduce((sum, line) => sum + line.quantity, 0)
  const totals = estimateTotals(lines, tenant, orderType)
  const categoriesWithItems = categories.filter((category) => category.items.length > 0)
  const items = categoriesWithItems.flatMap((category) => category.items)
  const covers = items.flatMap((item) => item.image_url ?? []).slice(0, 3)
  const popular = new Set(menu.popular_item_ids)
  const term = search.trim().toLowerCase()
  const matches = term ? items.filter((item) => `${item.name} ${item.description ?? ''}`.toLowerCase().includes(term)) : null
  const optional = (value: string) => value.trim() || null

  const checkout = useMutation({
    mutationFn: () =>
      api.placeOrder(tenant.slug, {
        branch_id: branchId!,
        type: orderType,
        customer_name: customer.customer_name.trim(),
        customer_phone: optional(customer.customer_phone),
        customer_email: optional(customer.customer_email),
        delivery_address: orderType === 'delivery' ? optional(customer.delivery_address) : null,
        table_number: orderType === 'dine_in' ? optional(customer.table_number) : null,
        notes: optional(customer.notes),
        items: lines.map((line) => ({
          menu_item_id: line.item.id,
          quantity: line.quantity,
          notes: line.notes || null,
          modifiers: line.modifiers.map(({ group, option }) => ({ group, option })),
        })),
      }),
    // The customer only ever sees their own order, by its private tracking token.
    onSuccess: ({ tracking }) => navigate(`/store/${tenant.slug}/order/${tracking.token}`, { replace: true }),
  })

  return (
    <div className="min-h-app">
      <StoreHeader tenant={tenant} cartCount={itemCount} onCart={() => setCartOpen(true)} />

      <div className="relative h-56 overflow-hidden bg-slate-950 sm:h-72">
        {/* One dish on a phone; up to three side by side where there is room, so none is blown up. */}
        <div className="absolute inset-y-0 right-0 flex w-full gap-px sm:w-3/4 lg:w-2/3">
          {covers.map((image, index) => (
            <img key={image} src={image} alt="" className={cn('h-full min-w-0 flex-1 object-cover', index > 0 && 'max-sm:hidden', index > 1 && 'max-lg:hidden')} />
          ))}
        </div>
        <div className="absolute inset-0 bg-linear-to-t from-slate-950/85 to-slate-950/10 sm:hidden" aria-hidden />
        <div className="absolute inset-y-0 right-0 w-3/4 bg-linear-to-r from-slate-950 to-transparent to-70% max-sm:hidden lg:w-2/3 lg:to-32%" aria-hidden />
        <div className="relative mx-auto flex h-full max-w-7xl flex-col justify-end px-4 pb-7 text-white sm:justify-center sm:px-6 sm:pb-0">
          <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">{tenant.name}</h1>
          <div className="mt-3 space-y-1.5 text-sm text-white/90">
            {branch?.address && (
              <p className="flex items-center gap-2">
                <MapPin className="size-3.5 shrink-0" aria-hidden />
                <span className="truncate">{branch.address}</span>
              </p>
            )}
            {branch?.phone && (
              <a href={`tel:${branch.phone.replace(/[^+\d]/g, '')}`} className="flex w-fit items-center gap-2 tabular-nums hover:text-white max-sm:hidden">
                <Phone className="size-3.5 shrink-0" aria-hidden />
                {branch.phone}
              </a>
            )}
          </div>
        </div>
      </div>

      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-4 sm:px-6">
          <div role="radiogroup" aria-label="Order type" className="inline-flex rounded-lg bg-slate-100 p-1">
            {ORDER_TYPES.map((option) => (
              <button
                key={option.type}
                type="button"
                role="radio"
                aria-checked={orderType === option.type}
                onClick={() => setOrderType(option.type)}
                className={cn(
                  'inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-sm font-semibold transition',
                  orderType === option.type ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
                )}
              >
                {option.icon}
                {TYPE_LABELS[option.type]}
              </button>
            ))}
          </div>
          {branches.length > 1 && (
            <Select value={branchId ?? ''} onChange={(event) => setBranchChoice(Number(event.target.value))} aria-label="Branch">
              {branches.map((candidate) => (
                <option key={candidate.id} value={candidate.id}>
                  {candidate.name}
                </option>
              ))}
            </Select>
          )}
          {orderType === 'delivery' && tenant.delivery_fee > 0 && <p className="text-sm text-slate-600 tabular-nums">{formatMoney(tenant.delivery_fee, tenant.currency)} delivery fee</p>}
          {items.length > 0 && (
            <label className="relative w-full sm:ml-auto sm:w-64">
              <span className="sr-only">Search the menu</span>
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search the menu"
                className="h-10 w-full rounded-lg border border-slate-200/80 bg-white pr-3 pl-9 text-sm shadow-card transition outline-none placeholder:text-slate-400 hover:border-slate-300 focus:border-brand focus:ring-2 focus:ring-brand/20"
              />
            </label>
          )}
        </div>
      </div>

      {categoriesWithItems.length > 1 && !matches && (
        <nav className="sticky top-[calc(var(--bar-h)+4rem)] z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-lg" aria-label="Menu categories">
          <div className="scrollbar-thin mx-auto flex max-w-7xl gap-1 overflow-x-auto px-2 py-2 sm:px-4">
            {categoriesWithItems.map((category) => (
              <a key={category.id} href={`#cat-${category.slug}`} className="rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
                {category.name}
              </a>
            ))}
          </div>
        </nav>
      )}

      <main className="mx-auto max-w-7xl space-y-12 px-4 py-8 sm:px-6">
        {categoriesWithItems.length === 0 && <EmptyState icon={<Utensils className="size-6" />} title="The menu is being prepared" description={`${tenant.name} hasn't put anything on sale yet. Check back soon.`} />}
        {(matches ? [{ id: 0, slug: 'results', name: pluralize(matches.length, 'dish', 'dishes'), items: matches }] : categoriesWithItems).map((category) => (
          <section key={category.id} id={`cat-${category.slug}`} className="scroll-mt-40">
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{category.name}</h2>
            {category.items.length === 0 && (
              <EmptyState
                icon={<SearchX className="size-6" />}
                title={`Nothing matches “${search.trim()}”`}
                action={
                  <button type="button" onClick={() => setSearch('')} className="text-sm font-semibold text-brand hover:underline">
                    Show the whole menu
                  </button>
                }
              />
            )}
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {category.items.map((item) => (
                <ItemCard key={item.id} item={item} currency={tenant.currency} popular={popular.has(item.id)} onOpen={() => setActiveItem(item)} />
              ))}
            </div>
          </section>
        ))}
      </main>

      <footer className={cn('mx-auto flex max-w-7xl items-center justify-between gap-4 border-t border-slate-200/80 px-4 py-6 text-xs text-slate-500 sm:px-6', itemCount > 0 && 'pb-28')}>
        <span>{tenant.name}</span>
        <Link to="/" className="transition-colors hover:text-slate-900">
          Powered by OmniServe
        </Link>
      </footer>

      <p role="status" className="sr-only">
        {pluralize(itemCount, 'item')} in your order
      </p>

      {itemCount > 0 && !cartOpen && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 p-4">
          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="pointer-events-auto mx-auto flex h-14 w-full max-w-md items-center gap-3 rounded-xl bg-brand px-5 text-brand-contrast shadow-xl shadow-slate-900/20 transition hover:brightness-110"
          >
            <span className="font-semibold">View order</span>
            <span className="text-sm tabular-nums opacity-90">{pluralize(itemCount, 'item')}</span>
            <span className="ml-auto font-semibold tabular-nums">{formatMoney(totals.total, tenant.currency)}</span>
          </button>
        </div>
      )}

      <Modal open={activeItem !== null} onClose={() => setActiveItem(null)} label={activeItem?.name ?? 'Menu item'}>
        {activeItem && (
          <ItemModal
            key={activeItem.id}
            item={activeItem}
            currency={tenant.currency}
            onAdd={(line) => {
              dispatch({ type: 'add', line })
              setActiveItem(null)
            }}
          />
        )}
      </Modal>

      <Drawer open={cartOpen} onClose={() => setCartOpen(false)} label="Your order" title="Your order" subtitle={branch && `${TYPE_LABELS[orderType]} · ${branch.name}`}>
        <CartPanel tenant={tenant} lines={lines} dispatch={dispatch} type={orderType} canOrder={branchId !== null} customer={customer} setCustomer={setCustomer} checkout={checkout} />
      </Drawer>
    </div>
  )
}

function ItemCard({ item, currency, popular, onOpen }: { item: MenuItem; currency: string; popular: boolean; onOpen: () => void }) {
  return (
    <button type="button" onClick={onOpen} className="group flex flex-col overflow-hidden rounded-xl border border-slate-200/80 bg-white text-left shadow-card transition duration-200 hover:border-slate-300 hover:shadow-raised focus-visible:outline-2 focus-visible:outline-brand">
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100">
        {item.image_url ? (
          <img src={item.image_url} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-105" />
        ) : (
          <div className="grid size-full place-items-center text-slate-300">
            <Utensils className="size-8" aria-hidden />
          </div>
        )}
        {popular && (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-slate-900 shadow-sm">
            <Flame className="size-3.5 text-orange-600" aria-hidden />
            Popular
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="font-semibold text-slate-900">{item.name}</h3>
        {item.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{item.description}</p>}
        <div className="mt-auto flex items-center justify-between pt-4">
          <span className="font-semibold text-slate-900 tabular-nums">{formatMoney(item.price, currency)}</span>
          <span className="grid size-8 place-items-center rounded-full border border-slate-200 text-slate-700 transition-colors group-hover:border-brand group-hover:bg-brand group-hover:text-brand-contrast">
            <Plus className="size-4" aria-hidden />
          </span>
        </div>
      </div>
    </button>
  )
}
