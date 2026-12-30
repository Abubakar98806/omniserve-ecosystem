import { useEffect, useMemo, useRef, useState } from 'react'
import { authKey, type AuthContext } from '../lib/api'
import { POLL_INTERVAL_MS } from '../lib/config'
import { createEcho, resolvePusherSettings, type OrderEventName, type OrderEventPayload } from '../lib/realtime'
import type { RealtimeConfig } from '../lib/types'

export type StreamMode = 'live' | 'connecting' | 'polling'

interface Options {
  auth: AuthContext | null
  tenantId: number | null | undefined
  realtime: RealtimeConfig | null | undefined
  onEvent: (event: OrderEventName, payload: OrderEventPayload) => void
}

interface ConnectionState {
  key: string | null
  connected: boolean
  failed: boolean
}

/**
 * Subscribes to private-tenant.{id}.orders via Laravel Echo + Pusher.
 * Falls back to polling every 5 s when Pusher is not configured, while the
 * socket is connecting, or when the connection/subscription fails.
 */
export function useOrderStream({ auth, tenantId, realtime, onEvent }: Options): { mode: StreamMode; refetchInterval: number } {
  const settings = useMemo(() => resolvePusherSettings(realtime), [realtime])
  const connectionKey = settings && auth && tenantId ? `${authKey(auth)}:${tenantId}:${settings.key}` : null
  const [state, setState] = useState<ConnectionState>({ key: null, connected: false, failed: false })
  const onEventRef = useRef(onEvent)

  useEffect(() => {
    onEventRef.current = onEvent
  }, [onEvent])

  useEffect(() => {
    if (!connectionKey || !settings || !auth || !tenantId) {
      return
    }

    const channelName = `tenant.${tenantId}.orders`
    const echo = createEcho(settings, auth)
    const pusher = echo.connector.pusher

    pusher.connection.bind('state_change', ({ current }: { current: string }) => {
      setState({
        key: connectionKey,
        connected: current === 'connected',
        failed: current === 'unavailable' || current === 'failed' || current === 'disconnected',
      })
    })

    echo
      .private(channelName)
      .listen('.order.created', (payload: OrderEventPayload) => onEventRef.current('order.created', payload))
      .listen('.order.status-updated', (payload: OrderEventPayload) => onEventRef.current('order.status-updated', payload))
      .error(() => setState({ key: connectionKey, connected: false, failed: true }))

    return () => {
      echo.leave(channelName)
      echo.disconnect()
    }
    // connectionKey captures every input that requires a new socket.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connectionKey])

  const current = state.key === connectionKey ? state : null
  const mode: StreamMode = !connectionKey ? 'polling' : current?.connected ? 'live' : current?.failed ? 'polling' : 'connecting'

  return { mode, refetchInterval: mode === 'live' ? 30_000 : POLL_INTERVAL_MS }
}
