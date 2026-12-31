import { useQueries, useQuery } from '@tanstack/react-query'
import { ArrowRight, ArrowUpRight, Bike, Check, Flame, Menu } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Wordmark } from '../../components/Wordmark'
import { buttonClass } from '../../components/ui/button-styles'
import { cn } from '../../components/ui/cn'
import { Popover } from '../../components/ui/Popover'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { api } from '../../lib/api'
import { PLATFORM_BRAND } from '../../lib/config'
import { PARTNERS } from '../../lib/partners'
import { PLANS } from '../../lib/plans'
import { homeFor } from '../../lib/roles'
import type { StorefrontMenu } from '../../lib/types'
import { useSession } from '../../state/session-context'
import { ProductPreview } from './ProductPreview'

const SECTIONS = [
  { href: '#platform', label: 'Platform' },
  { href: '#kitchen', label: 'Kitchen OS' },
  { href: '#storefronts', label: 'Storefronts' },
  { href: '#pricing', label: 'Pricing' },
]

const TRAIL = [
  { time: '18:42:07', status: 'Order placed', who: 'Customer, storefront', dot: 'bg-sky-500' },
  { time: '18:43:31', status: 'Preparing', who: 'Marco Rossi, Kitchen', dot: 'bg-amber-500' },
  { time: '18:52:10', status: 'Ready', who: 'Marco Rossi, Kitchen', dot: 'bg-emerald-500' },
  { time: '18:55:48', status: 'Out for delivery', who: 'Leo Martins, Rider', dot: 'bg-violet-500' },
  { time: '19:09:22', status: 'Completed', who: 'Leo Martins, Rider', dot: 'bg-slate-400' },
]

const TICKETS = [
  { number: '2041', type: 'Dine-in · Table 6', items: ['2× Bacon Stack Double', '1× Skinny Fries'], time: '03:20', target: '12:00', progress: 28, state: 'On time', text: 'text-emerald-300', bar: 'bg-emerald-400', border: 'border-white/10' },
  { number: '2038', type: 'Pickup', items: ['1× Buffalo Wings (8 pc)', '2× House Pink Lemonade'], time: '09:45', target: '12:00', progress: 81, state: 'Close to target', text: 'text-amber-300', bar: 'bg-amber-400', border: 'border-white/10' },
  { number: '2035', type: 'Delivery', items: ['1× Lab Power Bowl', '1× Oreo Cookie Shake'], time: '14:12', target: '12:00', progress: 100, state: 'Running late', text: 'text-rose-400', bar: 'bg-rose-500', border: 'border-rose-500/70' },
]

const KITCHEN_POINTS = [
  ['Every ticket has a clock', 'It counts from the moment the order reaches a station, against the prep time you set.'],
  ['Late orders stand out', 'Tickets turn amber as they near their target, and red once they pass it.'],
  ['One tap to move on', 'Start, ready, handed over. The customer and the rider see each change.'],
]

const BRANCHES = [
  ['Downtown', 100, '$12,480'],
  ['Riverside', 74, '$9,235'],
  ['Airport', 46, '$5,740'],
] as const

export function LandingPage() {
  const { session } = useSession()
  const menus = useQueries({
    queries: PARTNERS.map((partner) => ({
      queryKey: ['storefront', partner.slug],
      queryFn: () => api.storefrontMenu(partner.slug),
      staleTime: 60_000,
      retry: 1,
    })),
  })

  useBrandTheme(PLATFORM_BRAND, 'OmniServe · The operating system for multi-branch restaurants & cafés')

  return (
    <div className="min-h-app bg-white">
      <header className="sticky top-[var(--bar-h)] z-40 border-b border-slate-200/80 bg-white/85 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center gap-8 px-5">
          <Link to="/" aria-label="OmniServe home" className="flex rounded-lg">
            <Wordmark />
          </Link>
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {SECTIONS.map((section) => (
              <a key={section.href} href={section.href} className="rounded-lg px-3 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900">
                {section.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1 sm:gap-2">
            {session ? (
              <Link to={homeFor(session.user.role)} className={buttonClass('primary', 'sm')}>
                Open workspace
              </Link>
            ) : (
              <>
                <Link to="/login" className={buttonClass('ghost', 'sm', 'max-sm:hidden')}>
                  Sign In
                </Link>
                <Link to="/register" className={buttonClass('primary', 'sm')}>
                  Get Started
                </Link>
              </>
            )}
            <div className="md:hidden">
              <Popover label="Menu" panelClassName="w-52" triggerClassName="grid size-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100" trigger={<Menu className="size-5" aria-hidden />}>
                {(close) => (
                  <>
                    {SECTIONS.map((section) => (
                      <a key={section.href} href={section.href} onClick={close} className="block rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100">
                        {section.label}
                      </a>
                    ))}
                    {!session && (
                      <Link to="/login" className="mt-1 block border-t border-slate-100 px-3 py-2.5 text-sm font-medium text-slate-700">
                        Sign In
                      </Link>
                    )}
                  </>
                )}
              </Popover>
            </div>
          </div>
        </div>
      </header>

      <main>
        <section className="border-b border-slate-200/80 bg-slate-50">
          <div className="mx-auto max-w-6xl px-5 pt-14 pb-14 sm:pt-20 sm:pb-20">
            <div className="grid gap-x-12 gap-y-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-end">
              <h1 className="max-w-4xl text-4xl leading-[1.08] font-bold tracking-[-0.035em] text-balance text-slate-900 sm:text-6xl">
                The operating system for <span className="whitespace-nowrap">multi-branch</span> restaurants &amp; cafés
              </h1>
              <div className="lg:pb-1.5">
                <p className="max-w-2xl text-lg leading-relaxed text-pretty text-slate-600">
                  Take orders on your own branded storefront, run them through a live kitchen display, and see every branch's numbers in one place.
                </p>
                <div className="mt-7 flex flex-col gap-3 sm:flex-row">
                  <Link to="/register" className={buttonClass('brand', 'lg')}>
                    Get Started
                  </Link>
                  <Link to={`/store/${PARTNERS[0].slug}`} className={buttonClass('secondary', 'lg')}>
                    See a live storefront
                    <ArrowRight className="size-4" aria-hidden />
                  </Link>
                </div>
              </div>
            </div>
            <div className="mt-12 sm:mt-14">
              <ProductPreview menu={menus[0].data} />
            </div>
          </div>
        </section>

        <section id="platform" className="scroll-mt-16">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
            <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance text-slate-900 sm:text-4xl">One order, followed from tap to doorstep</h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">Storefront, kitchen, rider and head office all work on the same record, so nobody has to ask where the food is.</p>

            <div className="mt-12 grid grid-cols-1 gap-4 lg:grid-cols-6">
              <Tile className="lg:col-span-3 lg:row-span-2" title="A log of every step" body="Who changed the order, when, and from which IP address.">
                <ol className="mt-6">
                  {TRAIL.map((step, index) => (
                    <li key={step.status} className="relative flex gap-4 pb-6 last:pb-0">
                      {index < TRAIL.length - 1 && <span className="absolute top-4 left-[4.5px] h-full w-px bg-slate-200" aria-hidden />}
                      <span className={cn('relative mt-1.5 size-2.5 shrink-0 rounded-full', step.dot)} aria-hidden />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900">{step.status}</p>
                        <p className="text-sm text-slate-500">{step.who}</p>
                      </div>
                      <time className="text-sm text-slate-500 tabular-nums">{step.time}</time>
                    </li>
                  ))}
                </ol>
              </Tile>

              <Tile className="lg:col-span-3" title="Branches side by side" body="Revenue, prep time, peak hours and best sellers, for one branch or all of them.">
                <ul className="mt-5 space-y-3">
                  {BRANCHES.map(([name, share, revenue]) => (
                    <li key={name} className="grid grid-cols-[5rem_minmax(0,1fr)_4.5rem] items-center gap-3 text-sm">
                      <span className="text-slate-600">{name}</span>
                      <span className="h-2 rounded-full bg-slate-100">
                        <span className="block h-full rounded-full bg-brand" style={{ width: `${share}%` }} />
                      </span>
                      <span className="text-right font-semibold text-slate-900 tabular-nums">{revenue}</span>
                    </li>
                  ))}
                </ul>
              </Tile>

              <Tile className="lg:col-span-3" title="Change the menu mid-service" body="Edit a price, or take a sold-out dish off sale. The storefront follows straight away.">
                <ul className="mt-5 divide-y divide-slate-100 rounded-lg border border-slate-200/80">
                  {[
                    ['Truffle Parmesan Fries', '$6.50', true],
                    ['Lab Power Bowl', '$12.90', false],
                  ].map(([name, price, live]) => (
                    <li key={String(name)} className="flex items-center gap-4 px-4 py-2.5 text-sm">
                      <span className={cn('min-w-0 flex-1 truncate font-medium', live ? 'text-slate-900' : 'text-slate-500')}>{name}</span>
                      <span className="text-slate-600 tabular-nums">{price}</span>
                      <span className={cn('w-14 text-right text-xs font-semibold', live ? 'text-emerald-700' : 'text-slate-500')}>{live ? 'Live' : 'Hidden'}</span>
                    </li>
                  ))}
                </ul>
              </Tile>

              <Tile className="lg:col-span-2" title="Riders know what's next" body="They see what is ready to collect, where it is going, and one button to hand it over.">
                <p className="mt-5 flex items-center gap-3 text-sm text-slate-700">
                  <Bike className="size-5 text-brand" aria-hidden /> 3 ready to collect
                </p>
              </Tile>
              <Tile className="lg:col-span-2" title="Access by role" body="Owners run the workspace. Kitchen staff see the kitchen display. Riders see deliveries." />
              <Tile className="lg:col-span-2" title="Your data stays yours" body="Each restaurant works in its own isolated workspace, with its own menu, staff and orders." />
            </div>
          </div>
        </section>

        <section id="kitchen" className="scroll-mt-16 bg-night text-white">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
            <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-balance sm:text-4xl">A kitchen display that keeps time</h2>
            <div className="mt-12 grid gap-4 md:grid-cols-3">
              {TICKETS.map((ticket) => (
                <article key={ticket.number} className={cn('overflow-hidden rounded-xl border bg-night-raised', ticket.border)}>
                  <div className="flex items-start justify-between gap-3 p-5">
                    <div>
                      <h3 className="text-lg font-semibold tabular-nums">#{ticket.number}</h3>
                      <p className="text-sm text-slate-400">{ticket.type}</p>
                    </div>
                    <div className="text-right">
                      <p className={cn('flex items-center justify-end gap-1.5 text-2xl font-semibold tabular-nums', ticket.text)}>
                        {ticket.state === 'Running late' && <Flame className="size-5" aria-hidden />}
                        {ticket.time}
                      </p>
                      <p className="text-xs text-slate-400 tabular-nums">target {ticket.target}</p>
                    </div>
                  </div>
                  <div className="h-1 bg-white/5" aria-hidden>
                    <div className={cn('h-full', ticket.bar)} style={{ width: `${ticket.progress}%` }} />
                  </div>
                  <ul className="space-y-1.5 px-5 pt-4 text-sm text-slate-200">
                    {ticket.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <p className={cn('px-5 pt-4 pb-5 text-sm font-semibold', ticket.text)}>{ticket.state}</p>
                </article>
              ))}
            </div>
            <dl className="mt-12 grid gap-8 md:grid-cols-3">
              {KITCHEN_POINTS.map(([title, body]) => (
                <div key={title}>
                  <dt className="font-semibold">{title}</dt>
                  <dd className="mt-1.5 text-sm leading-relaxed text-slate-400">{body}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        <section id="storefronts" className="scroll-mt-16 border-b border-slate-200/80 bg-slate-50">
          <div className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Storefronts in your colours</h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">Pickup, delivery and dine-in ordering at your own link, with no marketplace in between.</p>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {PARTNERS.map((partner, index) => (
                <PartnerCard key={partner.slug} partner={partner} menu={menus[index].data} />
              ))}
            </div>
          </div>
        </section>

        <section id="pricing" className="scroll-mt-16">
          <div className="mx-auto max-w-5xl px-5 py-20 sm:py-28">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">Priced by branches, not by features</h2>
            <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">Every workspace starts in trial, with no card needed.</p>
            <div className="mt-10 grid gap-6 md:grid-cols-2">
              {PLANS.map((plan) => {
                const isPro = plan.id === 'pro'

                return (
                  <article key={plan.id} className={cn('flex flex-col rounded-2xl border p-7 sm:p-8', isPro ? 'border-night bg-night text-white' : 'border-slate-200/80 bg-white shadow-card')}>
                    <h3 className="text-lg font-semibold">{plan.name}</h3>
                    <p className={cn('mt-1 text-sm', isPro ? 'text-slate-300' : 'text-slate-600')}>{plan.pitch}</p>
                    <p className="mt-6 flex items-baseline gap-1.5">
                      <span className="font-display text-5xl font-semibold tracking-tight tabular-nums">${plan.price}</span>
                      <span className={cn('text-sm', isPro ? 'text-slate-300' : 'text-slate-500')}>/mo</span>
                    </p>
                    <p className="mt-2 text-sm font-medium">Up to {plan.branchLimit} branches</p>
                    <ul className={cn('mt-6 mb-8 space-y-3 border-t pt-6 text-sm', isPro ? 'border-white/15 text-slate-200' : 'border-slate-200/80 text-slate-700')}>
                      {plan.features.map((feature) => (
                        <li key={feature} className="flex gap-2.5">
                          <Check className={cn('mt-0.5 size-4 shrink-0', isPro ? 'text-white' : 'text-brand')} aria-hidden />
                          {feature}
                        </li>
                      ))}
                    </ul>
                    <Link to={`/register?plan=${plan.id}`} className={buttonClass(isPro ? 'light' : 'primary', 'md', 'mt-auto')}>
                      Start with {plan.name}
                    </Link>
                  </article>
                )
              })}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200/80">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-4 px-5 py-8 text-sm text-slate-500">
          <Wordmark />
          <ServiceStatus />
          <nav className="flex flex-wrap gap-x-6 gap-y-2 sm:ml-auto" aria-label="Footer">
            {SECTIONS.map((section) => (
              <a key={section.href} href={section.href} className="transition-colors hover:text-slate-900">
                {section.label}
              </a>
            ))}
            <Link to="/login" className="transition-colors hover:text-slate-900">
              Sign In
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  )
}

function Tile({ title, body, className, children }: { title: string; body: string; className?: string; children?: ReactNode }) {
  return (
    <article className={cn('rounded-2xl border border-slate-200/80 bg-white p-6 shadow-card sm:p-7', className)}>
      <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{body}</p>
      {children}
    </article>
  )
}

function PartnerCard({ partner, menu }: { partner: (typeof PARTNERS)[number]; menu?: StorefrontMenu }) {
  const photos = (menu?.categories.flatMap((category) => category.items) ?? []).filter((item) => item.image_url).slice(0, 3)

  return (
    <Link
      to={`/store/${partner.slug}`}
      className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card transition duration-200 hover:shadow-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
    >
      <div className="grid h-60 grid-cols-3 grid-rows-2 gap-px overflow-hidden" style={{ backgroundColor: partner.color }}>
        {photos.map((item, index) => (
          <img key={item.id} src={item.image_url!} alt={item.name} loading="lazy" className={cn('size-full object-cover', index === 0 && 'col-span-2 row-span-2')} />
        ))}
      </div>
      <div className="flex items-center gap-4 p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <h3 className="text-lg font-semibold text-slate-900">{partner.name}</h3>
          <p className="text-sm text-slate-500">
            {partner.tagline}
            {menu && <span className="tabular-nums"> · {menu.branches.length} branches</span>}
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-slate-900">
          Order now
          <ArrowUpRight className="size-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden />
        </span>
      </div>
    </Link>
  )
}

function ServiceStatus() {
  const health = useQuery({ queryKey: ['ping'], queryFn: api.ping, refetchInterval: 30_000, retry: 1 })

  return (
    <span className="inline-flex items-center gap-2 text-xs">
      <span className={cn('size-2 rounded-full', health.isSuccess ? 'bg-emerald-500' : health.isError ? 'bg-rose-500' : 'bg-slate-300')} aria-hidden />
      {health.isSuccess ? 'Service online' : health.isError ? 'Service unavailable' : 'Checking service'}
    </span>
  )
}
