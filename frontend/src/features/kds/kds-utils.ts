import type { KitchenStatus, Order, OrderStatus, Role } from '../../lib/types'

export const KDS_COLUMNS: { status: KitchenStatus; title: string; subtitle: string; dot: string }[] = [
  { status: 'pending', title: 'New', subtitle: 'Waiting to be started', dot: 'bg-sky-400' },
  { status: 'preparing', title: 'Preparing', subtitle: 'On the line now', dot: 'bg-amber-400' },
  { status: 'ready', title: 'Ready', subtitle: 'Waiting for the customer, table or rider', dot: 'bg-emerald-400' },
]

/** When the order entered its current kitchen stage (what the ticket timer counts from). */
export function stageStartedAt(order: Order): string {
  switch (order.status) {
    case 'preparing':
      return order.timeline.preparing_started_at ?? order.timeline.placed_at
    case 'ready':
      return order.timeline.ready_at ?? order.timeline.placed_at
    default:
      return order.timeline.placed_at
  }
}

/** Seconds in the current stage, using the server clock offset. */
export function stageElapsedSeconds(order: Order, now: number, skewMs: number): number {
  return Math.max(0, (now + skewMs - Date.parse(stageStartedAt(order))) / 1000)
}

export interface TicketAction {
  label: string
  target: OrderStatus
  tone: 'amber' | 'emerald' | 'sky'
}

/** The primary one-tap action a kitchen user can take on a ticket (mirrors the API state machine). */
export function primaryAction(order: Order): TicketAction | null {
  switch (order.status) {
    case 'pending':
      return { label: 'Start Cooking', target: 'preparing', tone: 'amber' }
    case 'preparing':
      return { label: 'Mark Ready', target: 'ready', tone: 'emerald' }
    case 'ready':
      return order.type === 'delivery' ? null : { label: order.type === 'dine_in' ? 'Served' : 'Picked Up', target: 'delivered', tone: 'sky' }
    default:
      return null
  }
}

/** Mirrors OrderStatus::roleMayTransitionTo(): only an owner can cancel food that is already plated. */
export function canCancel(order: Order, role: Role): boolean {
  return order.status === 'pending' || order.status === 'preparing' || (order.status === 'ready' && role === 'owner')
}

/** The timeline field to stamp optimistically when moving to a status. */
export function withOptimisticStatus(order: Order, status: OrderStatus, nowIso: string): Order {
  const timeline = { ...order.timeline }
  if (status === 'preparing') timeline.preparing_started_at = nowIso
  if (status === 'ready') timeline.ready_at = nowIso
  if (status === 'delivered') timeline.delivered_at = nowIso
  if (status === 'cancelled') timeline.cancelled_at = nowIso

  return { ...order, status, timeline }
}
