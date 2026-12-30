import { Fragment, useState, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { canAccess, type SCREEN_ROLES } from '../lib/roles'
import { useSession } from '../state/session-context'
import { AccessDenied } from './AccessDenied'

/** Guests go to sign-in; signed-in users without the right role get a 403 screen. */
export function RequireRole({ screen, children }: { screen: keyof typeof SCREEN_ROLES; children: ReactNode }) {
  const { session } = useSession()
  const location = useLocation()
  // Return here after sign-in only for guests who opened the link, not after someone signs out:
  // the next person to sign in must land on their own screen.
  const [arrivedAsGuest] = useState(session === null)

  if (!session) {
    return <Navigate to="/login" replace state={arrivedAsGuest ? { from: location.pathname + location.search } : null} />
  }

  if (!canAccess(session.user.role, screen)) {
    return <AccessDenied user={session.user} />
  }

  // Page state such as the branch filter belongs to one session: remount when it changes.
  return <Fragment key={session.token}>{children}</Fragment>
}
