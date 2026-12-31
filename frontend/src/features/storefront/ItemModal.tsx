import { Check, Clock, Minus, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { formatMoney, formatPriceDelta } from '../../lib/format'
import type { MenuItem, ModifierGroup, SelectedModifier } from '../../lib/types'
import { groupMax, modifierErrors, toSelectedModifiers, unitPrice } from './cart'

interface Props {
  item: MenuItem
  currency: string
  onAdd: (line: { item: MenuItem; quantity: number; modifiers: SelectedModifier[]; notes: string }) => void
}

/** Body of the item sheet: modifier groups (required / max respected), quantity and notes. */
export function ItemModal({ item, currency, onAdd }: Props) {
  const [selected, setSelected] = useState<Record<string, string[]>>(() =>
    Object.fromEntries(item.modifiers.filter((group) => group.required && groupMax(group) === 1 && group.options[0]).map((group) => [group.group, [group.options[0].name]])),
  )
  const [quantity, setQuantity] = useState(1)
  const [notes, setNotes] = useState('')
  const [touched, setTouched] = useState(false)

  const errors = modifierErrors(item.modifiers, selected)
  const modifiers = toSelectedModifiers(item.modifiers, selected)
  const valid = Object.keys(errors).length === 0
  const total = unitPrice(item, modifiers) * quantity

  const toggle = ({ group: groupName, required }: ModifierGroup, option: string, max: number) => {
    setSelected((current) => {
      const chosen = current[groupName] ?? []
      if (max === 1) {
        // Tapping the chosen option again clears it, unless the dish needs one.
        return { ...current, [groupName]: chosen[0] === option && !required ? [] : [option] }
      }
      if (chosen.includes(option)) {
        return { ...current, [groupName]: chosen.filter((name) => name !== option) }
      }
      if (chosen.length >= max) {
        return current
      }

      return { ...current, [groupName]: [...chosen, option] }
    })
  }

  const submit = () => {
    setTouched(true)
    if (valid) {
      onAdd({ item, quantity, modifiers, notes: notes.trim() })
    }
  }

  return (
    <>
      <div className="overflow-y-auto">
        {item.image_url && <img src={item.image_url} alt="" className="h-48 w-full object-cover sm:h-56" />}
        <div className="space-y-6 p-5 sm:p-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">{item.name}</h2>
            {item.description && <p className="mt-1 text-sm text-slate-600">{item.description}</p>}
            <div className="mt-3 flex items-center gap-3 text-sm">
              <span className="font-semibold text-slate-900 tabular-nums">{formatMoney(item.price, currency)}</span>
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Clock className="size-3.5" aria-hidden /> ~{item.prep_time_mins} min
              </span>
            </div>
          </div>

          {item.modifiers.map((group) => {
            const max = groupMax(group)
            const chosen = selected[group.group] ?? []
            const error = touched ? errors[group.group] : undefined

            return (
              <fieldset key={group.group}>
                <legend className="flex w-full items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{group.group}</span>
                  <span className={cn('rounded-full px-2 py-0.5 text-xs font-semibold', error ? 'bg-rose-100 text-rose-700' : group.required ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600')}>
                    {error ?? (group.required ? 'Required' : 'Optional')}
                    {max > 1 && !error && ` · up to ${max}`}
                  </span>
                </legend>
                <div className="mt-2 divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200/80">
                  {group.options.map((option) => {
                    const isOn = chosen.includes(option.name)
                    const disabled = !isOn && max > 1 && chosen.length >= max

                    return (
                      <button
                        key={option.name}
                        type="button"
                        role={max === 1 ? 'radio' : 'checkbox'}
                        aria-checked={isOn}
                        disabled={disabled}
                        onClick={() => toggle(group, option.name, max)}
                        className={cn('flex w-full items-center gap-3 px-4 py-3 text-left text-sm transition', isOn ? 'bg-brand/5' : 'hover:bg-slate-50', disabled && 'cursor-not-allowed opacity-40')}
                      >
                        <span
                          className={cn(
                            'grid size-5 shrink-0 place-items-center border-2 transition',
                            max === 1 ? 'rounded-full' : 'rounded-md',
                            isOn ? 'border-brand bg-brand text-brand-contrast' : 'border-slate-300',
                          )}
                        >
                          {isOn && <Check className="size-3" strokeWidth={3} aria-hidden />}
                        </span>
                        <span className="flex-1 font-medium text-slate-800">{option.name}</span>
                        <span className="text-slate-500 tabular-nums">{formatPriceDelta(option.price, currency)}</span>
                      </button>
                    )
                  })}
                </div>
              </fieldset>
            )
          })}

          <label className="block">
            <span className="text-sm font-semibold text-slate-900">Special instructions</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value.slice(0, 255))}
              rows={2}
              placeholder="No onions, extra napkins…"
              className="mt-2 w-full resize-none rounded-xl border border-slate-200/80 px-3 py-2 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </label>
        </div>
      </div>

      <div className="flex items-center gap-3 border-t border-slate-100 bg-white p-4">
        <div className="flex items-center rounded-xl border border-slate-200/80">
          <button type="button" aria-label="Decrease quantity" className="p-3 text-slate-600 disabled:opacity-30" disabled={quantity <= 1} onClick={() => setQuantity((value) => value - 1)}>
            <Minus className="size-4" />
          </button>
          <span className="w-8 text-center font-semibold tabular-nums" aria-live="polite">
            {quantity}
          </span>
          <button type="button" aria-label="Increase quantity" className="p-3 text-slate-600 disabled:opacity-30" disabled={quantity >= 50} onClick={() => setQuantity((value) => value + 1)}>
            <Plus className="size-4" />
          </button>
        </div>
        <Button variant="brand" size="lg" className="flex-1 justify-between" onClick={submit} aria-disabled={!valid}>
          <span>Add to order</span>
          <span className="tabular-nums">{formatMoney(total, currency)}</span>
        </Button>
      </div>
    </>
  )
}
