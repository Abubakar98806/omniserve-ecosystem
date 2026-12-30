import { LogOut, ShieldAlert } from 'lucide-react'
import { useLayoutEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import { useSession } from '../state/session-context'

/** Fixed security bar shown on every screen while a super admin acts as someone else. */
export function ImpersonationBar() {
  const { session, stopImpersonation } = useSession()
  const navigate = useNavigate()
  const [pending, setPending] = useState(false)
  const impersonation = session?.impersonation
  const active = Boolean(impersonation)

  // Sticky headers, drawers and full-height screens all offset themselves by --bar-h.
  useLayoutEffect(() => {
    if (!active) {
      return
    }

    document.documentElement.style.setProperty('--bar-h', '2.5rem')

    return () => {
      document.documentElement.style.removeProperty('--bar-h')
    }
  }, [active])

  if (!session || !impersonation) {
    return null
  }

  const exit = async () => {
    setPending(true)
    try {
      await stopImpersonation()
      navigate('/dashboard')
    } catch {
      // The provider already explained why; the bar stays.
    } finally {
      setPending(false)
    }
  }

  return (
    <div role="region" aria-label="Impersonation" className="fixed inset-x-0 top-0 z-[60] flex h-10 items-center justify-center gap-3 border-b border-amber-500/40 bg-amber-300 px-4 text-[13px] text-amber-950">
      <ShieldAlert className="size-4 shrink-0" aria-hidden />
      <p className="min-w-0 truncate">
        Viewing as <strong className="font-semibold">{session.user.name}</strong> · Impersonated by <strong className="font-semibold">{impersonation.impersonator.name}</strong>
      </p>
      <button
        type="button"
        disabled={pending}
        onClick={() => void exit()}
        className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-amber-950 px-2.5 text-xs font-semibold text-amber-50 transition-colors hover:bg-amber-900 disabled:opacity-60"
      >
        <LogOut className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">Exit Impersonation</span>
        <span className="sm:hidden">Exit</span>
      </button>
    </div>
  )
}
