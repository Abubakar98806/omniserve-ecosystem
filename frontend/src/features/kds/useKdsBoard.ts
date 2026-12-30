import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback, useMemo } from 'react'
import { useOrderStream } from '../../hooks/useOrderStream'
import { api, ApiError, authKey, type AuthContext } from '../../lib/api'
import { STATUS_LABELS, TYPE_LABELS } from '../../lib/format'
import type { KdsResponse, KitchenStatus, Order, OrderStatus, RealtimeConfig } from '../../lib/types'
import { useToast } from '../../state/toast-context'
import { KDS_COLUMNS, withOptimisticStatus } from './kds-utils'

export interface KdsData extends KdsResponse {
  /** server clock − local clock, in ms, so timers match the API. */
  skewMs: number
}

interface TransitionVariables {
  order: Order
  status: OrderStatus
}

const KITCHEN_STATUSES = KDS_COLUMNS.map((column) => column.status)

function isKitchenStatus(status: OrderStatus): status is KitchenStatus {
  return (KITCHEN_STATUSES as OrderStatus[]).includes(status)
}

function moveOrder(data: KdsData, order: Order, status: OrderStatus): KdsData {
  const columns = Object.fromEntries(
    KITCHEN_STATUSES.map((column) => [column, data.data[column].filter((candidate) => candidate.id !== order.id)]),
  ) as Record<KitchenStatus, Order[]>

  if (isKitchenStatus(status)) {
    const moved = withOptimisticStatus(order, status, new Date(Date.now() + data.skewMs).toISOString())
    columns[status] = [...columns[status], moved].sort((a, b) => Date.parse(a.timeline.placed_at) - Date.parse(b.timeline.placed_at))
  }

  const counts = Object.fromEntries(KITCHEN_STATUSES.map((column) => [column, columns[column].length])) as Record<KitchenStatus, number>

  return { ...data, data: columns, meta: { ...data.meta, counts, total: counts.pending + counts.preparing + counts.ready } }
}

interface Options {
  auth: AuthContext | null
  tenantId: number | null | undefined
  realtime: RealtimeConfig | null | undefined
  branchId?: number | null
}

/**
 * KDS data: GET /api/kds/orders kept fresh by Pusher events (or 5 s polling),
 * plus optimistic PATCH /api/orders/{id}/status transitions.
 */
export function useKdsBoard({ auth, tenantId, realtime, branchId = null }: Options) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const baseKey = useMemo(() => ['kds', authKey(auth)] as const, [auth])
  const queryKey = useMemo(() => [...baseKey, branchId ?? 'all'] as const, [baseKey, branchId])

  const onEvent = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: baseKey })
  }, [queryClient, baseKey])

  const stream = useOrderStream({ auth, tenantId, realtime, onEvent })

  const query = useQuery({
    queryKey,
    enabled: Boolean(auth),
    refetchInterval: stream.refetchInterval,
    refetchIntervalInBackground: true,
    queryFn: async (): Promise<KdsData> => {
      const previous = queryClient.getQueryData<KdsData>(queryKey)
      const response = await api.kds(auth!, branchId)
      const result: KdsData = { ...response, skewMs: Date.parse(response.meta.server_time) - Date.now() }

      if (previous) {
        const known = new Set(KITCHEN_STATUSES.flatMap((status) => previous.data[status].map((order) => order.id)))
        for (const order of result.data.pending.filter((candidate) => !known.has(candidate.id))) {
          toast({
            tone: 'info',
            title: `New order #${order.order_number}`,
            description: `${TYPE_LABELS[order.type]} · ${order.customer.name} · ${(order.items ?? []).reduce((sum, item) => sum + item.quantity, 0)} items`,
          })
        }
      }

      return result
    },
  })

  const mutationKey = useMemo(() => ['kds-transition', ...queryKey], [queryKey])

  const transition = useMutation({
    mutationKey,
    mutationFn: ({ order, status }: TransitionVariables) => api.updateOrderStatus(auth!, order.id, { status }),
    onMutate: async ({ order, status }) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<KdsData>(queryKey)
      if (previous) {
        queryClient.setQueryData<KdsData>(queryKey, moveOrder(previous, order, status))
      }

      return { previous }
    },
    onError: (error, { order, status }, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous)
      }
      toast({
        tone: 'error',
        title: `Couldn't mark #${order.order_number} ${STATUS_LABELS[status].toLowerCase()}`,
        description: error instanceof ApiError ? error.message : undefined,
      })
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: baseKey }),
  })

  const busyIds = useMutationState({
    filters: { mutationKey, status: 'pending' },
    select: (mutation) => (mutation.state.variables as TransitionVariables | undefined)?.order.id,
  })

  return {
    query,
    data: query.data,
    mode: stream.mode,
    busyIds: new Set(busyIds.filter((id): id is number => id !== undefined)),
    transition: (order: Order, status: OrderStatus) => transition.mutate({ order, status }),
  }
}
