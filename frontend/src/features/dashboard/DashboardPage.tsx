import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Menu, RefreshCw, ServerCrash } from 'lucide-react'
import { useCallback, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { StreamIndicator } from '../../components/StreamIndicator'
import { Button } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { EmptyState } from '../../components/ui/EmptyState'
import { Select } from '../../components/ui/Select'
import { Skeleton } from '../../components/ui/Spinner'
import { useActiveTenant } from '../../hooks/useActiveTenant'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { useOrderStream } from '../../hooks/useOrderStream'
import { api, authKey } from '../../lib/api'
import { PLATFORM_BRAND } from '../../lib/config'
import { useSession } from '../../state/session-context'
import { AccessLogTab } from './AccessLogTab'
import { MenuTab } from './MenuTab'
import { OrdersTab } from './OrdersTab'
import { OverviewTab } from './OverviewTab'
import { SettingsTab } from './SettingsTab'
import { Sidebar } from './Sidebar'
import { TeamTab } from './TeamTab'
import { PLATFORM_TABS, TAB_TITLES, WORKSPACE_TABS, type Tab } from './tabs'

export default function DashboardPage() {
  const queryClient = useQueryClient()
  const { session, auth, setInspectSlug } = useSession()
  const { tenant, isPlatform, realtime } = useActiveTenant()
  const [params] = useSearchParams()
  const [branchId, setBranchId] = useState<number | null>(null)
  const [days, setDays] = useState(7)
  const [navOpen, setNavOpen] = useState(false)
  const isSuperAdmin = session?.user.role === 'super_admin'

  const requested = params.get('tab') as Tab | null
  const tab: Tab = requested && (isPlatform ? PLATFORM_TABS : WORKSPACE_TABS).includes(requested) ? requested : 'overview'

  useBrandTheme(isPlatform ? PLATFORM_BRAND : tenant?.branding.primary_color, `${TAB_TITLES[tab]} · ${isPlatform ? 'OmniServe' : (tenant?.name ?? 'OmniServe')}`)

  const onEvent = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: ['analytics'] })
    void queryClient.invalidateQueries({ queryKey: ['orders'] })
  }, [queryClient])

  const stream = useOrderStream({ auth, tenantId: isPlatform ? null : tenant?.id, realtime, onEvent })

  const analytics = useQuery({
    queryKey: ['analytics', authKey(auth), branchId, days],
    queryFn: () => api.analytics(auth!, { days, branch_id: branchId }),
    enabled: Boolean(auth),
    refetchInterval: Math.max(stream.refetchInterval, 15_000),
    // Another period or branch keeps the old numbers up while it loads. Another workspace never does.
    placeholderData: (previous, previousQuery) => (previousQuery?.queryKey[1] === authKey(auth) ? previous : undefined),
  })

  const workspaces = useQuery({
    queryKey: ['admin', 'tenants'],
    queryFn: () => api.adminTenants(auth!),
    enabled: Boolean(auth) && isSuperAdmin,
    staleTime: 60_000,
  })

  const tenantLookup = useMemo(() => new Map((analytics.data?.saas?.tenants ?? []).map((item) => [item.id, item])), [analytics.data])
  const currencyFor = useCallback((tenantId: number) => (tenant ? tenant.currency : (tenantLookup.get(tenantId)?.currency ?? 'USD')), [tenant, tenantLookup])
  const tenantNameFor = isPlatform ? (tenantId: number) => tenantLookup.get(tenantId)?.name ?? `Workspace ${tenantId}` : null

  const changeScope = (slug: string) => {
    setBranchId(null)
    setInspectSlug(slug || null)
    setNavOpen(false)
  }

  const branches = isPlatform ? [] : (tenant?.branches ?? [])
  const title = tab !== 'overview' ? TAB_TITLES[tab] : isPlatform ? 'Platform overview' : isSuperAdmin ? (tenant?.name ?? 'Overview') : `Welcome back, ${session?.user.name.split(' ')[0]}`

  return (
    <div className="min-h-app lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
      <Sidebar tab={tab} tenant={tenant} isPlatform={isPlatform} workspaces={isSuperAdmin ? (workspaces.data?.data ?? []) : null} onScope={changeScope} open={navOpen} onClose={() => setNavOpen(false)} />

      <div className="min-w-0">
        <header className="sticky top-[var(--bar-h)] z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-lg">
          <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
            <button type="button" aria-label="Open menu" aria-expanded={navOpen} onClick={() => setNavOpen(true)} className="-ml-2 grid size-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden">
              <Menu className="size-5" aria-hidden />
            </button>
            <h1 className="min-w-0 truncate text-xl font-semibold tracking-tight text-slate-900">{title}</h1>
            {!isPlatform && <StreamIndicator mode={stream.mode} />}
            {(tab === 'overview' || tab === 'orders') && (
              <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
                {branches.length > 1 && (
                  <Select value={branchId ?? ''} onChange={(event) => setBranchId(event.target.value ? Number(event.target.value) : null)} aria-label="Branch" className="min-w-0 flex-1">
                    <option value="">All branches</option>
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                      </option>
                    ))}
                  </Select>
                )}
                {tab === 'overview' && (
                  <Select value={days} onChange={(event) => setDays(Number(event.target.value))} aria-label="Period" className="min-w-0 flex-1">
                    <option value={1}>Today</option>
                    <option value={7}>Last 7 days</option>
                    <option value={14}>Last 14 days</option>
                    <option value={30}>Last 30 days</option>
                  </Select>
                )}
                <Button variant="secondary" onClick={() => void queryClient.invalidateQueries()} aria-label="Refresh" className="px-3" icon={<RefreshCw className={cn('size-4', analytics.isFetching && 'animate-spin')} aria-hidden />} />
              </div>
            )}
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          {tab === 'overview' &&
            (analytics.data ? (
              <div className={cn('transition-opacity', analytics.isPlaceholderData && 'opacity-60')} aria-busy={analytics.isPlaceholderData}>
                <OverviewTab analytics={analytics.data} workspaces={workspaces.data?.data ?? []} onInspect={changeScope} />
              </div>
            ) : analytics.isError ? (
              <EmptyState
                icon={<ServerCrash className="size-5" />}
                title="Couldn't load your numbers"
                description={analytics.error.message}
                action={<Button onClick={() => void analytics.refetch()}>Try again</Button>}
                className="mt-16"
              />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {Array.from({ length: 4 }, (_, index) => (
                  <Skeleton key={index} className="h-32 rounded-xl" />
                ))}
                <Skeleton className="h-80 rounded-xl sm:col-span-2 xl:col-span-4" />
              </div>
            ))}
          {tab === 'orders' && auth && (
            <OrdersTab auth={auth} branchId={branchId} currencyFor={currencyFor} tenantNameFor={tenantNameFor} timeZone={tenant?.timezone} refetchInterval={Math.max(stream.refetchInterval, 10_000)} />
          )}
          {tab === 'menu' && auth && tenant && <MenuTab auth={auth} tenant={tenant} />}
          {tab === 'team' && auth && tenant && <TeamTab key={tenant.id} auth={auth} tenant={tenant} />}
          {tab === 'settings' && auth && tenant && <SettingsTab key={tenant.id} auth={auth} tenant={tenant} />}
          {tab === 'access' && auth && <AccessLogTab auth={auth} />}
        </main>
      </div>
    </div>
  )
}
