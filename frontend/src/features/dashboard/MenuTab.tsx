import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronDown, Clock, ImageOff, Layers, Plus, UtensilsCrossed } from 'lucide-react'
import { useState, type KeyboardEvent } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { cn } from '../../components/ui/cn'
import { EmptyState } from '../../components/ui/EmptyState'
import { Modal } from '../../components/ui/Modal'
import { Skeleton } from '../../components/ui/Spinner'
import { Switch } from '../../components/ui/Switch'
import { api, ApiError, authKey, type AuthContext } from '../../lib/api'
import { formatMoney, formatPriceDelta, pluralize } from '../../lib/format'
import type { Category, MenuItem, Tenant } from '../../lib/types'
import { useToast } from '../../state/toast-context'
import { NewItemForm } from './NewItemForm'

type Patch = Partial<Pick<MenuItem, 'is_available' | 'price' | 'prep_time_mins'>>

/** Menu & modifier manager: GET /api/menu + PATCH /api/menu-items/{id}. */
export function MenuTab({ auth, tenant }: { auth: AuthContext; tenant: Tenant }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const queryKey = ['menu', authKey(auth)]
  const [adding, setAdding] = useState(false)
  const query = useQuery({ queryKey, queryFn: () => api.menu(auth) })

  const update = useMutation({
    mutationFn: ({ item, patch }: { item: MenuItem; patch: Patch }) => api.updateMenuItem(auth, item.id, patch),
    onMutate: async ({ item, patch }) => {
      await queryClient.cancelQueries({ queryKey })
      const previous = queryClient.getQueryData<{ data: Category[] }>(queryKey)
      if (previous) {
        queryClient.setQueryData(queryKey, {
          data: previous.data.map((category) => ({
            ...category,
            items: category.items.map((candidate) => (candidate.id === item.id ? { ...candidate, ...patch } : candidate)),
          })),
        })
      }
      return { previous }
    },
    onSuccess: (_result, { item, patch }) => {
      const what =
        patch.is_available !== undefined
          ? patch.is_available
            ? 'is back on the menu'
            : 'is hidden from the storefront'
          : 'was updated'
      toast({ tone: 'success', title: `${item.name} ${what}` })
    },
    onError: (error, _variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(queryKey, context.previous)
      }
      toast({ tone: 'error', title: 'Menu update failed', description: error instanceof ApiError ? error.message : undefined })
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey })
      void queryClient.invalidateQueries({ queryKey: ['storefront', tenant.slug] })
    },
  })

  if (query.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-40" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  if (query.isError) {
    return <p className="text-sm text-rose-600">{query.error.message}</p>
  }

  const categories = query.data?.data ?? []
  const items = categories.flatMap((category) => category.items)
  const hidden = items.filter((item) => !item.is_available).length

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 text-sm text-slate-600">
        <Badge tone="slate">{pluralize(items.length, 'item')}</Badge>
        <Badge tone={hidden ? 'amber' : 'green'}>{hidden ? `${hidden} hidden` : 'All live'}</Badge>
        <span className="min-w-0 flex-1 basis-64">Select a price or prep time to edit it. Changes reach the storefront straight away.</span>
        {categories.length > 0 && (
          <Button onClick={() => setAdding(true)} icon={<Plus className="size-4" aria-hidden />}>
            Add item
          </Button>
        )}
      </div>
      {categories.length === 0 && <EmptyState icon={<UtensilsCrossed className="size-5" />} title="No menu yet" />}
      {categories.map((category) => (
        <Card key={category.id}>
          <header className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
            <h2 className="text-sm font-semibold text-slate-900">{category.name}</h2>
            <span className="text-xs text-slate-500 tabular-nums">{pluralize(category.items.length, 'item')}</span>
          </header>
          {category.items.length === 0 && <p className="px-5 py-4 text-sm text-slate-500">Nothing here yet.</p>}
          <ul className="divide-y divide-slate-100">
            {category.items.map((item) => (
              <MenuRow key={item.id} item={item} currency={tenant.currency} busy={update.isPending && update.variables?.item.id === item.id} onPatch={(patch) => update.mutate({ item, patch })} />
            ))}
          </ul>
        </Card>
      ))}

      <Modal open={adding} onClose={() => setAdding(false)} label="Add a menu item">
        <NewItemForm
          auth={auth}
          categories={categories}
          currency={tenant.currency}
          onCreated={(item) => {
            setAdding(false)
            toast({ tone: 'success', title: `${item.name} is on the menu` })
            void queryClient.invalidateQueries({ queryKey })
            void queryClient.invalidateQueries({ queryKey: ['storefront', tenant.slug] })
          }}
        />
      </Modal>
    </div>
  )
}

function MenuRow({ item, currency, busy, onPatch }: { item: MenuItem; currency: string; busy: boolean; onPatch: (patch: Patch) => void }) {
  const [expanded, setExpanded] = useState(false)
  const modifierCount = item.modifiers.reduce((sum, group) => sum + group.options.length, 0)

  return (
    <li className={cn('px-5 py-3.5 transition', !item.is_available && 'bg-slate-50/80')}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:flex-nowrap">
        {item.image_url ? (
          <img src={item.image_url} alt="" loading="lazy" className={cn('size-14 shrink-0 rounded-xl object-cover', !item.is_available && 'opacity-40 grayscale')} />
        ) : (
          <span className="grid size-14 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-400">
            <ImageOff className="size-5" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className={cn('font-semibold', item.is_available ? 'text-slate-900' : 'text-slate-500')}>{item.name}</p>
          <p className="truncate text-xs text-slate-500">{item.description}</p>
          {item.modifiers.length > 0 && (
            <button type="button" onClick={() => setExpanded((open) => !open)} aria-expanded={expanded} className="mt-1 inline-flex items-center gap-1 text-xs font-medium whitespace-nowrap text-slate-600 hover:text-slate-900 hover:underline">
              <Layers className="size-3.5" aria-hidden />
              {pluralize(item.modifiers.length, 'modifier group')}
              <span className="max-sm:hidden"> · {modifierCount} options</span>
              <ChevronDown className={cn('size-3.5 transition', expanded && 'rotate-180')} aria-hidden />
            </button>
          )}
        </div>
        <div className="order-last flex w-full items-center gap-5 pl-14 sm:order-none sm:w-auto sm:pl-0">
          <InlineNumber
            label={`Price of ${item.name}`}
            value={item.price}
            step={0.05}
            min={0}
            format={(value) => formatMoney(value, currency)}
            onCommit={(price) => onPatch({ price })}
          />
          <InlineNumber
            label={`Prep time of ${item.name} in minutes`}
            value={item.prep_time_mins}
            step={1}
            min={1}
            format={(value) => (
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5 text-slate-400" aria-hidden />
                {value} min
              </span>
            )}
            onCommit={(prep) => onPatch({ prep_time_mins: Math.round(prep) })}
          />
        </div>
        <div className="flex w-24 items-center justify-end gap-2">
          <span className={cn('text-xs font-medium', item.is_available ? 'text-emerald-600' : 'text-slate-400')}>{item.is_available ? 'Live' : 'Hidden'}</span>
          <Switch checked={item.is_available} disabled={busy} onChange={(is_available) => onPatch({ is_available })} label={`${item.name} available`} />
        </div>
      </div>

      {expanded && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 sm:pl-[72px]">
          {item.modifiers.map((group) => (
            <div key={group.group} className="rounded-xl border border-slate-200/80 p-3">
              <div className="flex items-center gap-2">
                <p className="text-sm font-semibold text-slate-800">{group.group}</p>
                {group.required ? <Badge tone="brand">Required</Badge> : <Badge>Optional</Badge>}
                <span className="ml-auto text-xs text-slate-500">max {group.max ?? 1}</span>
              </div>
              <ul className="mt-2 space-y-1">
                {group.options.map((option) => (
                  <li key={option.name} className="flex justify-between text-sm text-slate-600">
                    <span>{option.name}</span>
                    <span className="text-slate-500 tabular-nums">{formatPriceDelta(option.price, currency) || 'included'}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </li>
  )
}

function InlineNumber({
  label,
  value,
  step,
  min,
  format,
  onCommit,
}: {
  label: string
  value: number
  step: number
  min: number
  format: (value: number) => React.ReactNode
  onCommit: (value: number) => void
}) {
  const [draft, setDraft] = useState<string | null>(null)

  const commit = () => {
    if (draft === null) {
      return
    }

    const next = Number(draft)
    setDraft(null)
    if (Number.isFinite(next) && next >= min && next !== value) {
      onCommit(Math.round(next * 100) / 100)
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Enter') commit()
    if (event.key === 'Escape') setDraft(null)
  }

  return draft === null ? (
    <button
      type="button"
      onClick={() => setDraft(String(value))}
      aria-label={`Edit ${label}`}
      className="min-w-20 rounded-lg px-2 py-1 text-right text-sm font-semibold text-slate-800 tabular-nums transition hover:bg-slate-100"
    >
      {format(value)}
    </button>
  ) : (
    <input
      autoFocus
      type="number"
      aria-label={label}
      value={draft}
      step={step}
      min={min}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={onKeyDown}
      className="h-8 w-24 rounded-lg border border-brand px-2 text-right text-sm font-semibold tabular-nums outline-none focus:ring-2 focus:ring-brand/20"
    />
  )
}
