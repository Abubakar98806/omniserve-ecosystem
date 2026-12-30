import { ShieldX } from 'lucide-react'
import { Link } from 'react-router'
import { useBrandTheme } from '../hooks/useBrandTheme'
import { homeFor, ROLE_TITLES } from '../lib/roles'
import type { User } from '../lib/types'
import { buttonClass } from './ui/button-styles'
import { Wordmark } from './Wordmark'

/** 403 screen for a signed-in user whose role does not include this page. */
export function AccessDenied({ user }: { user: User }) {
  useBrandTheme(null, 'Access denied · OmniServe')

  return (
    <div className="flex min-h-app flex-col bg-white">
      <header className="px-5 py-6 sm:px-10">
        <Wordmark />
      </header>
      <main className="grid flex-1 place-items-center px-5 pb-24">
        <div className="max-w-md text-center">
          <span className="mx-auto grid size-12 place-items-center rounded-xl border border-slate-200/80 text-slate-500 shadow-card">
            <ShieldX className="size-6" aria-hidden />
          </span>
          <p className="mt-6 text-sm font-semibold text-slate-500 tabular-nums">Error 403</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Access denied</h1>
          <p className="mt-2 text-slate-600">
            {user.name}, your {ROLE_TITLES[user.role]} account doesn't include this page. Ask the workspace owner if you need it.
          </p>
          <Link to={homeFor(user.role)} replace className={buttonClass('primary', 'md', 'mt-6')}>
            Go to my workspace
          </Link>
        </div>
      </main>
    </div>
  )
}
