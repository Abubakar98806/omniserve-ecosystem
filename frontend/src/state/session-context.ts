import { createContext, useContext } from 'react'
import type { AuthContext } from '../lib/api'
import type { Impersonation, RealtimeConfig, RegisterPayload, Tenant, User } from '../lib/types'

export interface StoredSession {
  token: string
  expiresAt: string
  user: User
  /** The tenant the user belongs to (null for the super admin). */
  tenant: Tenant | null
  realtime: RealtimeConfig
  /** Kept after the browser closes (localStorage) or only for this tab (sessionStorage). */
  remember: boolean
  /** Super admin only: tenant to view via X-Tenant-Slug (null = every tenant). */
  inspectSlug: string | null
  impersonation: Impersonation | null
  /** While impersonating: the super admin's own session, restored on exit. */
  origin: StoredSession | null
}

export interface SessionValue {
  session: StoredSession | null
  /** Credentials for API calls, with the correct X-Tenant-Slug for the current view. */
  auth: AuthContext | null
  login: (credentials: { email: string; password: string; remember: boolean }) => Promise<StoredSession>
  register: (payload: RegisterPayload) => Promise<StoredSession>
  logout: () => void
  impersonate: (userId: number) => Promise<StoredSession>
  stopImpersonation: () => Promise<void>
  setInspectSlug: (slug: string | null) => void
}

export const SessionContext = createContext<SessionValue | null>(null)

export function useSession(): SessionValue {
  const value = useContext(SessionContext)

  if (!value) {
    throw new Error('useSession must be used inside <SessionProvider>')
  }

  return value
}
