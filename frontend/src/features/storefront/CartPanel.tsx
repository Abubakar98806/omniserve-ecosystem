import { AlertCircle, Minus, Plus, ShoppingBag, Trash2 } from 'lucide-react'
import type { Dispatch, FormEvent, SetStateAction } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState } from '../../components/ui/EmptyState'
import { Field } from '../../components/ui/Field'
import { ApiError } from '../../lib/api'
import { formatMoney } from '../../lib/format'
import type { OrderType, Tenant } from '../../lib/types'
import { EMPTY_CUSTOMER, estimateTotals, lineTotal, type CartAction, type CartLine, type Customer } from './cart'
import { Totals } from './Totals'

interface Props {
  tenant: Tenant
  lines: CartLine[]
  dispatch: Dispatch<CartAction>
  type: OrderType
  canOrder: boolean
  /** Customer details and checkout live in the page, so closing the cart loses neither. */
  customer: Customer
  setCustomer: Dispatch<SetStateAction<Customer>>
  checkout: { mutate: () => void; isPending: boolean; error: Error | null }
}

/** Cart lines, customer details and checkout, shown in the slide-over. */
export function CartPanel({ tenant, lines, dispatch, type, canOrder, customer, setCustomer, checkout }: Props) {
  const totals = estimateTotals(lines, tenant, type)
  const apiError = checkout.error instanceof ApiError ? checkout.error : null
  const otherErrors = apiError ? Object.entries(apiError.errors).filter(([field]) => !(field in EMPTY_CUSTOMER)) : []

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (lines.length > 0 && !checkout.isPending) {
      checkout.mutate()
    }
  }

  const bind = (name: keyof Customer) => ({
    name,
    value: customer[name],
    onChange: (event: { target: { value: string } }) => setCustomer((current) => ({ ...current, [name]: event.target.value })),
    error: apiError?.field(name),
  })

  if (lines.length === 0) {
    return (
      <EmptyState icon={<ShoppingBag className="size-6" />} title="Your order is empty" description="Add something from the menu to get started." className="py-12" />
    )
  }

  return (
    <form onSubmit={submit} className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5 scrollbar-thin">
        <ul className="divide-y divide-slate-100">
          {lines.map((line) => (
            <li key={line.key} className="flex gap-3 py-3 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-slate-900">{line.item.name}</p>
                {line.modifiers.length > 0 && <p className="mt-0.5 text-xs text-slate-500">{line.modifiers.map((modifier) => modifier.option).join(' · ')}</p>}
                {line.notes && <p className="mt-0.5 text-xs text-amber-700 italic">“{line.notes}”</p>}
                <div className="mt-2 flex items-center gap-1">
                  <button type="button" aria-label={`Remove one ${line.item.name}`} onClick={() => dispatch({ type: 'quantity', key: line.key, quantity: line.quantity - 1 })} className="grid size-8 place-items-center rounded-lg border border-slate-200/80 text-slate-600 hover:bg-slate-50">
                    {line.quantity === 1 ? <Trash2 className="size-3.5" /> : <Minus className="size-3.5" />}
                  </button>
                  <span className="w-7 text-center text-sm font-semibold tabular-nums">{line.quantity}</span>
                  <button type="button" aria-label={`Add one ${line.item.name}`} onClick={() => dispatch({ type: 'quantity', key: line.key, quantity: line.quantity + 1 })} className="grid size-8 place-items-center rounded-lg border border-slate-200/80 text-slate-600 hover:bg-slate-50">
                    <Plus className="size-3.5" />
                  </button>
                </div>
              </div>
              <span className="text-sm font-semibold text-slate-900 tabular-nums">{formatMoney(lineTotal(line), tenant.currency)}</span>
            </li>
          ))}
        </ul>

        <div role="group" aria-labelledby="cart-details" className="space-y-4 border-t border-slate-100 pt-5">
          <h3 id="cart-details" className="text-base font-semibold text-slate-900">
            Your details
          </h3>
          <Field label="Name" required autoComplete="name" maxLength={120} {...bind('customer_name')} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label={type === 'delivery' ? 'Phone' : 'Phone (optional)'} type="tel" required={type === 'delivery'} autoComplete="tel" {...bind('customer_phone')} />
            <Field label="Email (optional)" type="email" autoComplete="email" {...bind('customer_email')} />
          </div>
          {type === 'delivery' && <Field label="Delivery address" required autoComplete="street-address" placeholder="Street, number, apartment" {...bind('delivery_address')} />}
          {type === 'dine_in' && <Field label="Table number" required {...bind('table_number')} />}
          <Field label="Order notes (optional)" placeholder="Allergies, gate code" {...bind('notes')} />
        </div>

        {otherErrors.length > 0 && (
          <div className="flex gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200" role="alert">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            <ul className="space-y-1">
              {otherErrors.map(([field, messages]) => (
                <li key={field}>{messages[0]}</li>
              ))}
            </ul>
          </div>
        )}
        {checkout.error && apiError?.status !== 422 && (
          <p className="flex gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200" role="alert">
            <AlertCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
            {apiError?.status === 429 ? 'Too many orders from this device. Please wait a moment and try again.' : checkout.error.message}
          </p>
        )}
      </div>

      <div className="space-y-3 border-t border-slate-100 bg-white p-5">
        <Totals totals={totals} currency={tenant.currency} taxRate={tenant.tax_rate} />
        <Button type="submit" variant="brand" size="lg" className="w-full" loading={checkout.isPending} disabled={!canOrder}>
          {canOrder ? 'Place order' : 'No branch is open'}
        </Button>
      </div>
    </form>
  )
}
