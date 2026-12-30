import { Badge } from '../../components/ui/Badge'
import { STATUS_LABELS } from '../../lib/format'
import type { OrderStatus } from '../../lib/types'

const TONES: Record<OrderStatus, 'blue' | 'amber' | 'green' | 'violet' | 'slate' | 'red'> = {
  pending: 'blue',
  preparing: 'amber',
  ready: 'green',
  dispatched: 'violet',
  delivered: 'slate',
  cancelled: 'red',
}

export function StatusBadge({ status }: { status: OrderStatus }) {
  return <Badge tone={TONES[status]}>{STATUS_LABELS[status]}</Badge>
}
