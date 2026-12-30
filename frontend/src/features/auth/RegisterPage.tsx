import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router'
import { Button } from '../../components/ui/Button'
import { cn } from '../../components/ui/cn'
import { Field } from '../../components/ui/Field'
import { Select } from '../../components/ui/Select'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { APP_VERSION, PLATFORM_BRAND } from '../../lib/config'
import { CURRENCIES, PLANS } from '../../lib/plans'
import { homeFor } from '../../lib/roles'
import type { Plan } from '../../lib/types'
import { useSession } from '../../state/session-context'
import { AuthLayout, FormAlert } from './AuthLayout'
import { fieldError, formError } from './auth-errors'
import { PasswordField } from './PasswordField'

const FIELDS = ['restaurant_name', 'name', 'email', 'password', 'currency', 'plan']
const currencyNames = new Intl.DisplayNames(['en'], { type: 'currency' })

export default function RegisterPage() {
  const { session, register } = useSession()
  const [params] = useSearchParams()
  const [form, setForm] = useState({ restaurant_name: '', name: '', email: '', password: '', currency: 'USD' })
  const [plan, setPlan] = useState<Plan>(params.get('plan') === 'pro' ? 'pro' : 'starter')

  useBrandTheme(PLATFORM_BRAND, 'Create your workspace · OmniServe')

  const create = useMutation({
    mutationFn: () => register({ ...form, plan, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
  })

  if (session) {
    return <Navigate to={homeFor(session.user.role)} replace />
  }

  const bind = (name: keyof typeof form) => ({
    name,
    value: form[name],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [name]: event.target.value })),
    error: fieldError(create.error, name),
  })

  const submit = (event: FormEvent) => {
    event.preventDefault()
    create.mutate()
  }

  const alert = formError(create.error, FIELDS)

  return (
    <AuthLayout footer={<span className="tabular-nums">{APP_VERSION}</span>}>
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Create your workspace</h1>
      <p className="mt-2 text-sm text-slate-600">
        Already have one?{' '}
        <Link to="/login" className="font-semibold text-brand hover:underline">
          Sign in
        </Link>
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <Field label="Restaurant name" required minLength={2} maxLength={120} autoComplete="organization" {...bind('restaurant_name')} />
        <Field label="Your name" required maxLength={120} autoComplete="name" {...bind('name')} />
        <Field label="Work email" type="email" required autoComplete="username" placeholder="you@restaurant.com" {...bind('email')} />
        <PasswordField label="Password" required minLength={8} autoComplete="new-password" hint="At least 8 characters, with letters and numbers." {...bind('password')} />
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-slate-700">Currency</span>
          <Select className="w-full" name="currency" value={form.currency} onChange={(event) => setForm((current) => ({ ...current, currency: event.target.value }))}>
            {CURRENCIES.map((code) => (
              <option key={code} value={code}>
                {code} · {currencyNames.of(code)}
              </option>
            ))}
          </Select>
        </label>

        <fieldset>
          <legend className="mb-1.5 text-sm font-medium text-slate-700">Plan</legend>
          <div className="grid grid-cols-2 gap-3">
            {PLANS.map((option) => (
              <label
                key={option.id}
                className={cn(
                  'cursor-pointer rounded-xl border p-4 transition has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand',
                  plan === option.id ? 'border-brand ring-1 ring-brand' : 'border-slate-200/80 shadow-card hover:border-slate-300',
                )}
              >
                <input type="radio" name="plan" value={option.id} checked={plan === option.id} onChange={() => setPlan(option.id)} className="sr-only" />
                <span className="block text-sm font-semibold text-slate-900">{option.name}</span>
                <span className="mt-1 block text-slate-900 tabular-nums">
                  <span className="text-xl font-semibold">${option.price}</span>
                  <span className="text-sm text-slate-500">/mo</span>
                </span>
                <span className="mt-1 block text-xs text-slate-500">Up to {option.branchLimit} branches</span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500">Your workspace starts in trial. No card needed.</p>
        </fieldset>

        {alert && <FormAlert>{alert}</FormAlert>}
        <Button type="submit" className="w-full" loading={create.isPending}>
          Create workspace
        </Button>
      </form>
    </AuthLayout>
  )
}
