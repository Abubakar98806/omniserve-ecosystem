import { BarChart3, ChefHat, ClipboardList, LogOut, Settings, ShieldCheck, Store, UtensilsCrossed } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { Avatar } from '../../components/Avatar'
import { TenantLogo } from '../../components/TenantLogo'
import { cn } from '../../components/ui/cn'
import { Wordmark } from '../../components/Wordmark'
import { ROLE_TITLES } from '../../lib/roles'
import type { AdminTenant, Tenant } from '../../lib/types'
import { useSession } from '../../state/session-context'
import { PLATFORM_TABS, TAB_TITLES, tabHref, WORKSPACE_TABS, type Tab } from './tabs'

const ICONS: Record<Tab, ReactNode> = {
  overview: <BarChart3 className="size-4.5" aria-hidden />,
  orders: <ClipboardList className="size-4.5" aria-hidden />,
  menu: <UtensilsCrossed className="size-4.5" aria-hidden />,
  settings: <Settings className="size-4.5" aria-hidden />,
  access: <ShieldCheck className="size-4.5" aria-hidden />,
}

interface Props {
  tab: Tab
  tenant: Tenant | null
  isPlatform: boolean
  /** Super admin only: workspaces to switch between. */
  workspaces: AdminTenant[] | null
  onScope: (slug: string) => void
  open: boolean
  onClose: () => void
}

export function Sidebar({ tab, tenant, isPlatform, workspaces, onScope, open, onClose }: Props) {
  const { session, logout } = useSession()
  const navigate = useNavigate()

  if (!session) {
    return null
  }

  const { user } = session
  const tabs = isPlatform ? PLATFORM_TABS : WORKSPACE_TABS
  const tabLink = (id: Tab) => (
    <NavLink key={id} to={tabHref(id)} icon={ICONS[id]} active={tab === id} onClick={onClose}>
      {TAB_TITLES[id]}
    </NavLink>
  )

  return (
    <>
      {open && <button type="button" aria-label="Close menu" onClick={onClose} className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden" />}
      <aside
        className={cn(
          open ? 'flex' : 'hidden',
          'fixed top-[var(--bar-h)] bottom-0 left-0 z-50 w-64 flex-col border-r border-slate-200/80 bg-white lg:sticky lg:bottom-auto lg:z-30 lg:flex lg:h-app lg:self-start',
        )}
      >
        <div className="flex h-16 shrink-0 items-center px-5">
          <Link to="/" aria-label="OmniServe home" className="flex rounded-lg">
            <Wordmark />
          </Link>
        </div>

        <div className="px-3 pb-3">
          {workspaces ? (
            <label className="block px-2">
              <span className="mb-1.5 block text-xs font-medium text-slate-500">Workspace</span>
              <select
                value={session.inspectSlug ?? ''}
                onChange={(event) => onScope(event.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200/80 bg-white px-2 text-sm font-medium text-slate-800 shadow-card outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
              >
                <option value="">All workspaces</option>
                {workspaces.map((workspace) => (
                  <option key={workspace.slug} value={workspace.slug}>
                    {workspace.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            tenant && (
              <div className="flex items-center gap-3 px-2 py-1">
                <TenantLogo key={tenant.id} name={tenant.name} logoUrl={tenant.branding.logo_url} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{tenant.name}</p>
                  <p className="text-xs text-slate-500 capitalize">{tenant.plan} plan</p>
                </div>
              </div>
            )
          )}
        </div>

        <nav aria-label="Workspace" className="scrollbar-thin flex-1 space-y-0.5 overflow-y-auto px-3">
          {tabs.filter((id) => id !== 'settings').map(tabLink)}
          {user.role === 'owner' && (
            <NavLink to="/kds" icon={<ChefHat className="size-4.5" aria-hidden />}>
              Kitchen Display
            </NavLink>
          )}
          {tenant && !isPlatform && (
            <NavLink to={`/store/${tenant.slug}`} icon={<Store className="size-4.5" aria-hidden />}>
              Storefront
            </NavLink>
          )}
          {tabs.includes('settings') && tabLink('settings')}
        </nav>

        <div className="flex items-center gap-3 border-t border-slate-200/80 p-4">
          <Avatar name={user.name} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-slate-900">{user.name}</p>
            <p className="truncate text-xs text-slate-500">{ROLE_TITLES[user.role]}</p>
          </div>
          {!session.impersonation && (
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => {
                logout()
                navigate('/login', { replace: true })
              }}
              className="grid size-9 place-items-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </aside>
    </>
  )
}

function NavLink({ to, icon, active = false, onClick, children }: { to: string; icon: ReactNode; active?: boolean; onClick?: () => void; children: ReactNode }) {
  return (
    <Link
      to={to}
      onClick={onClick}
      aria-current={active ? 'page' : undefined}
      className={cn('flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors', active ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900')}
    >
      {icon}
      {children}
    </Link>
  )
}
