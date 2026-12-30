import Echo from 'laravel-echo'
import Pusher from 'pusher-js'
import type { AuthContext } from './api'
import { API_BASE_URL, PUSHER_ENV } from './config'
import type { Order, OrderStatus, RealtimeConfig } from './types'

export interface PusherSettings {
  key: string
  cluster: string
  host: string
  port?: number
  scheme: string
}

export type OrderEventName = 'order.created' | 'order.status-updated'

export interface OrderEventPayload {
  order: Order
  previous_status?: OrderStatus
  status?: OrderStatus
  changed_by?: { id: number; name: string; role: string } | null
}

/**
 * Pusher settings from VITE_PUSHER_* first, then from the API's realtime config
 * when its broadcaster is "pusher". Null means: use polling.
 */
export function resolvePusherSettings(realtime: RealtimeConfig | null | undefined): PusherSettings | null {
  if (PUSHER_ENV.key) {
    return { ...PUSHER_ENV }
  }

  if (realtime?.driver === 'pusher' && realtime.key) {
    // The API reports its REST host (api-<cluster>.pusher.com); only a custom host matters to the client.
    const customHost = realtime.host && !realtime.host.endsWith('pusher.com') ? realtime.host : ''

    return {
      key: realtime.key,
      cluster: realtime.cluster || 'mt1',
      host: customHost,
      port: customHost ? (realtime.port ?? undefined) : undefined,
      scheme: realtime.scheme || 'https',
    }
  }

  return null
}

export function createEcho(settings: PusherSettings, auth: AuthContext): Echo<'pusher'> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${auth.token}`,
    Accept: 'application/json',
  }

  if (auth.tenantSlug) {
    headers['X-Tenant-Slug'] = auth.tenantSlug
  }

  const useTls = settings.scheme !== 'http'

  return new Echo<'pusher'>({
    broadcaster: 'pusher',
    Pusher,
    key: settings.key,
    cluster: settings.cluster,
    forceTLS: useTls,
    authEndpoint: `${API_BASE_URL}/broadcasting/auth`,
    bearerToken: auth.token,
    auth: { headers },
    ...(settings.host
      ? {
          wsHost: settings.host,
          wsPort: settings.port ?? 80,
          wssPort: settings.port ?? 443,
          enabledTransports: useTls ? ['wss'] : ['ws'],
        }
      : {}),
  })
}
