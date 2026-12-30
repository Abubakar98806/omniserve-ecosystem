import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { Field } from '../../components/ui/Field'
import { Select } from '../../components/ui/Select'
import { Switch } from '../../components/ui/Switch'
import { ApiError, api, type AuthContext } from '../../lib/api'
import { PLANS } from '../../lib/plans'
import type { Branch, Tenant } from '../../lib/types'
import { useToast } from '../../state/toast-context'
import { SUBSCRIPTION_TONE } from './viz'

const TIMEZONES = Intl.supportedValuesOf('timeZone')

/** Workspace details, branches and plan. PATCH /api/workspace and /api/branches/{id}. */
export function SettingsTab({ auth, tenant }: { auth: AuthContext; tenant: Tenant }) {
  const plan = PLANS.find((option) => option.id === tenant.plan)
  const branches = tenant.branches ?? []

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-6">
        <WorkspaceForm auth={auth} tenant={tenant} />
        <Card>
          <CardHeader title="Branches" subtitle="Customers choose from the active branches when they order." />
          <ul className="divide-y divide-slate-100">
            {branches.map((branch) => (
              <BranchRow key={branch.id} auth={auth} branch={branch} slug={tenant.slug} />
            ))}
          </ul>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Plan"
          action={
            <Badge tone={SUBSCRIPTION_TONE[tenant.subscription_status]} className="capitalize">
              {tenant.subscription_status.replace('_', ' ')}
            </Badge>
          }
        />
        <div className="p-5">
          <p className="font-display text-2xl font-semibold text-slate-900">{plan?.name ?? tenant.plan}</p>
          {plan && (
            <>
              <p className="mt-1 text-sm text-slate-600 tabular-nums">${plan.price} per month</p>
              <div className="mt-5 flex justify-between text-sm">
                <span className="text-slate-600">Branches</span>
                <span className="font-semibold text-slate-900 tabular-nums">
                  {branches.length} of {plan.branchLimit}
                </span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-100" aria-hidden>
                <div className="h-full rounded-full bg-slate-900" style={{ width: `${Math.min(100, (branches.length / plan.branchLimit) * 100)}%` }} />
              </div>
            </>
          )}
        </div>
      </Card>
    </div>
  )
}

/** Refresh everything that shows workspace details, including the public storefront. */
function useRefreshWorkspace(slug: string) {
  const queryClient = useQueryClient()

  return () => {
    void queryClient.invalidateQueries({ queryKey: ['me'] })
    void queryClient.invalidateQueries({ queryKey: ['storefront', slug] })
  }
}

function WorkspaceForm({ auth, tenant }: { auth: AuthContext; tenant: Tenant }) {
  const toast = useToast()
  const refresh = useRefreshWorkspace(tenant.slug)
  const [form, setForm] = useState({
    name: tenant.name,
    primary_color: tenant.branding.primary_color,
    timezone: tenant.timezone,
    tax_rate: String(tenant.tax_rate),
    delivery_fee: String(tenant.delivery_fee),
  })

  const save = useMutation({
    mutationFn: () => api.updateWorkspace(auth, { ...form, tax_rate: Number(form.tax_rate), delivery_fee: Number(form.delivery_fee) }),
    onSuccess: () => {
      refresh()
      toast({ tone: 'success', title: 'Workspace saved' })
    },
    onError: (error) => toast({ tone: 'error', title: "Couldn't save the workspace", description: error.message }),
  })

  const bind = (name: keyof typeof form) => ({
    name,
    value: form[name],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [name]: event.target.value })),
    error: save.error instanceof ApiError ? save.error.field(name) : undefined,
  })

  return (
    <Card>
      <CardHeader title="Workspace" subtitle="Used on your storefront and on every new order." />
      <form
        className="space-y-5 p-5"
        onSubmit={(event: FormEvent) => {
          event.preventDefault()
          save.mutate()
        }}
      >
        <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_9rem]">
          <Field label="Restaurant name" required minLength={2} maxLength={120} {...bind('name')} />
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Brand colour</span>
            <span className="flex h-10 items-center gap-2.5 rounded-lg border border-slate-200/80 px-2 shadow-card focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
              <input type="color" value={form.primary_color} onChange={bind('primary_color').onChange} className="size-6 cursor-pointer rounded border-0 bg-transparent p-0" />
              <span className="text-sm text-slate-700 uppercase tabular-nums">{form.primary_color}</span>
            </span>
          </label>
        </div>
        <div className="grid gap-5 sm:grid-cols-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Time zone</span>
            <Select className="w-full" value={form.timezone} onChange={bind('timezone').onChange}>
              {!TIMEZONES.includes(form.timezone) && <option>{form.timezone}</option>}
              {TIMEZONES.map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </Select>
          </label>
          <Field label="Tax rate (%)" type="number" required min={0} max={100} step={0.01} {...bind('tax_rate')} />
          <Field label={`Delivery fee (${tenant.currency})`} type="number" required min={0} max={9999.99} step={0.01} {...bind('delivery_fee')} />
        </div>
        <Button type="submit" loading={save.isPending}>
          Save changes
        </Button>
      </form>
    </Card>
  )
}

function BranchRow({ auth, branch, slug }: { auth: AuthContext; branch: Branch; slug: string }) {
  const toast = useToast()
  const refresh = useRefreshWorkspace(slug)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({ name: branch.name, address: branch.address, phone: branch.phone ?? '' })

  const save = useMutation({
    mutationFn: (patch: Parameters<typeof api.updateBranch>[2]) => api.updateBranch(auth, branch.id, patch),
    onSuccess: ({ data }) => {
      refresh()
      setEditing(false)
      toast({ tone: 'success', title: `${data.name} saved` })
    },
    onError: (error) => toast({ tone: 'error', title: "Couldn't save the branch", description: error.message }),
  })

  if (!editing) {
    return (
      <li className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-slate-900">{branch.name}</p>
          <p className="text-sm text-slate-500">{branch.address || 'Add an address so customers and riders can find you.'}</p>
          {branch.phone && <p className="text-sm text-slate-500 tabular-nums">{branch.phone}</p>}
        </div>
        <span className="text-xs font-medium text-slate-600">{branch.is_active ? 'Active' : 'Inactive'}</span>
        <Switch checked={branch.is_active} disabled={save.isPending} onChange={(is_active) => save.mutate({ is_active })} label={`${branch.name} active`} />
        <Button variant="secondary" size="sm" onClick={() => setEditing(true)} aria-label={`Edit ${branch.name}`}>
          Edit
        </Button>
      </li>
    )
  }

  const bind = (name: keyof typeof form) => ({
    value: form[name],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [name]: event.target.value })),
    error: save.error instanceof ApiError ? save.error.field(name) : undefined,
  })

  return (
    <li className="px-5 py-4">
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault()
          save.mutate({ ...form, phone: form.phone.trim() || null })
        }}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Branch name" required maxLength={120} {...bind('name')} />
          <Field label="Phone" type="tel" maxLength={30} {...bind('phone')} />
        </div>
        <Field label="Address" required maxLength={255} {...bind('address')} />
        <div className="flex gap-2">
          <Button type="submit" size="sm" loading={save.isPending}>
            Save branch
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
            Cancel
          </Button>
        </div>
      </form>
    </li>
  )
}
