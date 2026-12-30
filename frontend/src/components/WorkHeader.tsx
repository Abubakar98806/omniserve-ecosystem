import { LayoutDashboard, LogOut } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link, useNavigate } from 'react-router'
import { ROLE_TITLES } from '../lib/roles'
import type { Tenant } from '../lib/types'
import { useSession } from '../state/session-context'
import { Avatar } from './Avatar'
import { TenantLogo } from './TenantLogo'
import { cn } from './ui/cn'

/** Slim header for the single-purpose staff screens (kitchen display and rider queue). */
export function WorkHeader({ tenant, title, dark = false, children }: { tenant: Tenant | null; title: string; dark?: boolean; children?: ReactNode }) {
  const { session, logout } = useSession()
  const navigate = useNavigate()

  if (!session) {
    return null
  }

  const quiet = dark ? 'text-slate-400' : 'text-slate-500'
  const iconButton = cn('grid size-9 place-items-center rounded-lg transition-colors', dark ? 'text-slate-400 hover:bg-white/10 hover:text-white' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900')

  return (
    <header className={cn('sticky top-[var(--bar-h)] z-40 border-b', dark ? 'border-white/10 bg-night text-slate-100' : 'border-slate-200/80 bg-white text-slate-900')}>
      <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
        <TenantLogo name={tenant?.name ?? session.tenant?.name ?? 'OmniServe'} logoUrl={tenant?.branding.logo_url} />
        <div className="min-w-0">
          <h1 className="truncate text-[15px] leading-tight font-semibold">{title}</h1>
          <p className={cn('truncate text-xs', quiet)}>{tenant?.name ?? session.tenant?.name}</p>
        </div>
        <div className="ml-auto flex shrink-0 items-center gap-2 sm:gap-3">
          {children}
          {session.user.role === 'owner' && (
            <Link to="/dashboard" aria-label="Back to dashboard" title="Back to dashboard" className={iconButton}>
              <LayoutDashboard className="size-4.5" aria-hidden />
            </Link>
          )}
          <span className={cn('flex items-center gap-2.5 border-l pl-3', dark ? 'border-white/10' : 'border-slate-200/80')}>
            <Avatar name={session.user.name} dark={dark} />
            <span className="hidden lg:block">
              <span className="block text-[13px] leading-tight font-semibold">{session.user.name}</span>
              <span className={cn('block text-xs', quiet)}>{ROLE_TITLES[session.user.role]}</span>
            </span>
          </span>
          {!session.impersonation && (
            <button
              type="button"
              aria-label="Sign out"
              title="Sign out"
              className={iconButton}
              onClick={() => {
                logout()
                navigate('/login', { replace: true })
              }}
            >
              <LogOut className="size-4" aria-hidden />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
