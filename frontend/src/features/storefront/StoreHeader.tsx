import { ArrowLeft, ShoppingBag } from 'lucide-react'
import { Link } from 'react-router'
import { TenantLogo } from '../../components/TenantLogo'
import { Wordmark } from '../../components/Wordmark'
import { buttonClass } from '../../components/ui/button-styles'
import { canAccess } from '../../lib/roles'
import type { Tenant } from '../../lib/types'
import { useSession } from '../../state/session-context'

/** Public header: the restaurant's brand and the cart. Only workspace managers see a way back to the console. */
export function StoreHeader({ tenant, cartCount = 0, onCart }: { tenant: Tenant | null; cartCount?: number; onCart?: () => void }) {
  const { session } = useSession()

  return (
    <header className="sticky top-[var(--bar-h)] z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-lg">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6">
        {tenant ? (
          <Link to={`/store/${tenant.slug}`} className="flex min-w-0 items-center gap-3 rounded-lg">
            <TenantLogo name={tenant.name} logoUrl={tenant.branding.logo_url} />
            <span className="font-display truncate font-semibold tracking-tight text-slate-900">{tenant.name}</span>
          </Link>
        ) : (
          <Link to="/" aria-label="OmniServe home" className="flex rounded-lg">
            <Wordmark />
          </Link>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          {session && canAccess(session.user.role, '/dashboard') && (
            <Link to="/dashboard" aria-label="Back to workspace" className={buttonClass('ghost', 'md', 'px-3')}>
              <ArrowLeft className="size-4" aria-hidden />
              <span className="hidden sm:inline">Back to workspace</span>
            </Link>
          )}
          {onCart && (
            <button type="button" onClick={onCart} aria-label={`Open cart, ${cartCount} ${cartCount === 1 ? 'item' : 'items'}`} className={buttonClass(cartCount ? 'brand' : 'secondary', 'md', 'px-3.5')}>
              <ShoppingBag className="size-4" aria-hidden />
              <span className="tabular-nums">{cartCount}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}
