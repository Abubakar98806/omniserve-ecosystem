import type { MenuItem, ModifierGroup, OrderType, SelectedModifier, Tenant } from '../../lib/types'

export const EMPTY_CUSTOMER = { customer_name: '', customer_phone: '', customer_email: '', delivery_address: '', table_number: '', notes: '' }
export type Customer = typeof EMPTY_CUSTOMER

export interface CartLine {
  key: string
  item: MenuItem
  quantity: number
  modifiers: SelectedModifier[]
  notes: string
}

export type CartAction =
  | { type: 'add'; line: Omit<CartLine, 'key'> }
  | { type: 'quantity'; key: string; quantity: number }
  | { type: 'remove'; key: string }
  | { type: 'clear' }

/** Lines with the same item, modifiers and notes are merged. */
export function lineKey(itemId: number, modifiers: SelectedModifier[], notes: string): string {
  const mods = modifiers
    .map((modifier) => `${modifier.group}=${modifier.option}`)
    .sort()
    .join('|')

  return `${itemId}::${mods}::${notes.trim().toLowerCase()}`
}

export function cartReducer(state: CartLine[], action: CartAction): CartLine[] {
  switch (action.type) {
    case 'add': {
      const key = lineKey(action.line.item.id, action.line.modifiers, action.line.notes)
      const existing = state.find((line) => line.key === key)
      if (existing) {
        return state.map((line) => (line.key === key ? { ...line, quantity: Math.min(50, line.quantity + action.line.quantity) } : line))
      }

      return [...state, { ...action.line, key }]
    }
    case 'quantity':
      return action.quantity <= 0
        ? state.filter((line) => line.key !== action.key)
        : state.map((line) => (line.key === action.key ? { ...line, quantity: Math.min(50, action.quantity) } : line))
    case 'remove':
      return state.filter((line) => line.key !== action.key)
    case 'clear':
      return []
  }
}

export function unitPrice(item: MenuItem, modifiers: SelectedModifier[]): number {
  return item.price + modifiers.reduce((sum, modifier) => sum + modifier.price, 0)
}

export function lineTotal(line: CartLine): number {
  return unitPrice(line.item, line.modifiers) * line.quantity
}

const cents = (amount: number) => Math.round(amount * 100)

/** Mirrors the server's cent-based pricing; the order response carries the authoritative totals. */
export function estimateTotals(lines: CartLine[], tenant: Tenant, type: OrderType) {
  const subtotal = lines.reduce((sum, line) => sum + cents(lineTotal(line)), 0)
  const tax = Math.round((subtotal * tenant.tax_rate) / 100)
  const delivery = type === 'delivery' && lines.length > 0 ? cents(tenant.delivery_fee) : 0

  return { subtotal: subtotal / 100, tax: tax / 100, delivery_fee: delivery / 100, total: (subtotal + tax + delivery) / 100 }
}

export const groupMax = (group: ModifierGroup) => Math.max(1, group.max ?? 1)

/** Error message per group, or null when the selection is valid. */
export function modifierErrors(groups: ModifierGroup[], selected: Record<string, string[]>): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const group of groups) {
    const count = selected[group.group]?.length ?? 0
    if (group.required && count === 0) {
      errors[group.group] = 'Required'
    } else if (count > groupMax(group)) {
      errors[group.group] = `Choose up to ${groupMax(group)}`
    }
  }

  return errors
}

export function toSelectedModifiers(groups: ModifierGroup[], selected: Record<string, string[]>): SelectedModifier[] {
  return groups.flatMap((group) =>
    (selected[group.group] ?? []).flatMap((name) => {
      const option = group.options.find((candidate) => candidate.name === name)

      return option ? [{ group: group.group, option: option.name, price: option.price }] : []
    }),
  )
}
