import { createPortal } from 'react-dom'
import { formatTimestamp, TYPE_LABELS } from '../../lib/format'
import type { Order } from '../../lib/types'

/** Till-roll receipt. Hidden on screen; index.css prints it alone when it is on the page. */
export function Receipt({ order, money, timeZone }: { order: Order; money: (amount: number) => string; timeZone?: string }) {
  const { totals, branch } = order

  return createPortal(
    <article className="receipt" aria-hidden>
      <header>
        <h1>{branch?.name}</h1>
        {branch?.address && <p>{branch.address}</p>}
        {branch?.phone && <p>{branch.phone}</p>}
      </header>
      <section>
        <p className="receipt-number">#{order.order_number}</p>
        <p>
          {TYPE_LABELS[order.type]}
          {order.table_number && ` · Table ${order.table_number}`}
        </p>
        <p>{formatTimestamp(order.timeline.placed_at, timeZone)}</p>
      </section>
      <section>
        <p>{order.customer.name}</p>
        {order.customer.phone && <p>{order.customer.phone}</p>}
        {order.delivery_address && <p>{order.delivery_address}</p>}
        {order.notes && <p>Note: {order.notes}</p>}
      </section>
      <table>
        <tbody>
          {(order.items ?? []).map((item) => (
            <tr key={item.id}>
              <td>{item.quantity}×</td>
              <td>
                {item.name}
                {item.modifiers.length > 0 && <small>{item.modifiers.map((modifier) => modifier.option).join(', ')}</small>}
                {item.notes && <small>{item.notes}</small>}
              </td>
              <td>{money(item.line_total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <dl>
        <Line label="Subtotal" value={money(totals.subtotal)} />
        {totals.tax > 0 && <Line label="Tax" value={money(totals.tax)} />}
        {totals.delivery_fee > 0 && <Line label="Delivery" value={money(totals.delivery_fee)} />}
        <Line label="Total" value={money(totals.total)} />
      </dl>
      <footer>Thank you for your order</footer>
    </article>,
    document.body,
  )
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  )
}
