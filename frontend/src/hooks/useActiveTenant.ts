import { useQuery } from '@tanstack/react-query'
import { api, authKey } from '../lib/api'
import type { RealtimeConfig, Tenant } from '../lib/types'
import { useSession } from '../state/session-context'

/**
 * The tenant the current view is acting on, refreshed from GET /api/me with the
 * same X-Tenant-Slug the rest of the app sends. Null for the super admin's
 * cross-tenant (platform) view.
 */
export function useActiveTenant(): { tenant: Tenant | null; isPlatform: boolean; realtime: RealtimeConfig | null; isLoading: boolean } {
  const { session, auth } = useSession()
  const isSuperAdmin = session?.user.role === 'super_admin'

  const me = useQuery({
    queryKey: ['me', authKey(auth)],
    queryFn: () => api.me(auth!),
    enabled: Boolean(auth),
    staleTime: 60_000,
  })

  const tenant = me.data ? me.data.tenant : isSuperAdmin ? null : (session?.tenant ?? null)

  return {
    tenant,
    isPlatform: isSuperAdmin && !session?.inspectSlug,
    realtime: me.data?.realtime ?? session?.realtime ?? null,
    isLoading: me.isLoading,
  }
}
