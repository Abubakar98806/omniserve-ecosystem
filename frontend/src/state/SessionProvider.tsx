import { useQueryClient } from '@tanstack/react-query'
import { startTransition, useCallback, useMemo, useRef, useState, type ReactNode } from 'react'
import { api, ApiError, type AuthContext } from '../lib/api'
import type { LoginResponse, RegisterPayload } from '../lib/types'
import { SessionContext, type SessionValue, type StoredSession } from './session-context'
import { useToast } from './toast-context'

const STORAGE_KEY = 'omniserve.session.v2'

const isLive = (session: StoredSession | null | undefined): boolean => Boolean(session?.user?.role) && new Date(session!.expiresAt).getTime() > Date.now()

function readStoredSession(): StoredSession | null {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY) ?? window.localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? (JSON.parse(raw) as StoredSession) : null

    return isLive(parsed) ? parsed : isLive(parsed?.origin) ? parsed!.origin : null
  } catch {
    return null
  }
}

function storeSession(session: StoredSession | null): void {
  try {
    window.sessionStorage.removeItem(STORAGE_KEY)
    window.localStorage.removeItem(STORAGE_KEY)
    if (session) {
      ;(session.remember ? window.localStorage : window.sessionStorage).setItem(STORAGE_KEY, JSON.stringify(session))
    }
  } catch {
    // Storage is blocked: the session lasts until the page is closed.
  }
}

function toSession(response: LoginResponse, remember: boolean, origin: StoredSession | null = null): StoredSession {
  return {
    token: response.token,
    expiresAt: response.expires_at,
    user: response.user,
    tenant: response.tenant,
    realtime: response.realtime,
    remember,
    inspectSlug: null,
    impersonation: response.impersonation,
    origin,
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const toast = useToast()
  const queryClient = useQueryClient()
  const [session, setSession] = useState<StoredSession | null>(readStoredSession)
  const current = useRef(session)

  /** A transition, so the new session and the navigation that follows it land in one render. */
  const commit = useCallback((next: StoredSession | null) => {
    current.current = next
    storeSession(next)
    startTransition(() => setSession(next))
  }, [])

  /** The API rejected this token. Fall back to the super admin's own session if there is one. */
  const expire = useCallback(
    (token: string) => {
      const expired = current.current
      if (expired?.token !== token) {
        return
      }

      commit(isLive(expired.origin) ? expired.origin : null)
      toast(
        expired.impersonation
          ? { tone: 'info', title: 'Impersonation ended', description: 'You are back in your own account.' }
          : { tone: 'warning', title: 'Session ended', description: 'Please sign in again.' },
      )
    },
    [commit, toast],
  )

  const toAuth = useCallback(
    (source: StoredSession): AuthContext => ({
      token: source.token,
      tenantSlug: source.user.role === 'super_admin' ? source.inspectSlug : (source.tenant?.slug ?? null),
      onExpired: () => expire(source.token),
    }),
    [expire],
  )

  const login = useCallback<SessionValue['login']>(
    async (credentials) => {
      const next = toSession(await api.login(credentials), credentials.remember)
      commit(next)

      return next
    },
    [commit],
  )

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const next = toSession(await api.register(payload), false)
      commit(next)

      return next
    },
    [commit],
  )

  const logout = useCallback(() => {
    const active = current.current
    commit(null)
    queryClient.removeQueries({ predicate: (query) => query.queryKey[0] !== 'storefront' })
    if (active) {
      // Best effort: the local session is gone either way, and the token expires on its own.
      void api.logout({ token: active.token, tenantSlug: null }).catch(() => undefined)
    }
  }, [commit, queryClient])

  const impersonate = useCallback(
    async (userId: number) => {
      const admin = current.current
      if (!admin || admin.user.role !== 'super_admin') {
        throw new Error('Only a super admin can impersonate.')
      }

      const next = toSession(await api.impersonate(toAuth(admin), userId), admin.remember, admin)
      commit(next)

      return next
    },
    [commit, toAuth],
  )

  const stopImpersonation = useCallback(async () => {
    const active = current.current
    if (!active?.impersonation || !active.origin) {
      return
    }

    try {
      await api.stopImpersonation({ token: active.origin.token, tenantSlug: null }, active.impersonation.id)
      commit(active.origin)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        commit(null)
        toast({ tone: 'warning', title: 'Session ended', description: 'Please sign in again.' })
      } else {
        // Stay put: the token is still valid, so do not pretend it was revoked.
        toast({ tone: 'error', title: "Couldn't exit impersonation", description: error instanceof Error ? error.message : undefined })
        throw error
      }
    }
  }, [commit, toast])

  const setInspectSlug = useCallback(
    (slug: string | null) => {
      if (current.current?.user.role === 'super_admin') {
        commit({ ...current.current, inspectSlug: slug })
      }
    },
    [commit],
  )

  const auth = useMemo(() => (session ? toAuth(session) : null), [session, toAuth])

  const value = useMemo<SessionValue>(
    () => ({ session, auth, login, register, logout, impersonate, stopImpersonation, setInspectSlug }),
    [session, auth, login, register, logout, impersonate, stopImpersonation, setInspectSlug],
  )

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}
