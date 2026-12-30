import { useMutation } from '@tanstack/react-query'
import { MailCheck } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Modal } from '../../components/ui/Modal'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { api } from '../../lib/api'
import { APP_VERSION, DEV_AUTOFILL, PLATFORM_BRAND } from '../../lib/config'
import { canAccess, homeFor } from '../../lib/roles'
import { useSession } from '../../state/session-context'
import { AuthLayout, FormAlert } from './AuthLayout'
import { fieldError, formError } from './auth-errors'
import { PasswordField } from './PasswordField'

export default function LoginPage() {
  const { session, login } = useSession()
  const location = useLocation()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(false)
  const [recovering, setRecovering] = useState(false)
  const from = (location.state as { from?: string } | null)?.from

  useBrandTheme(PLATFORM_BRAND, 'Sign in · OmniServe')

  const signIn = useMutation({ mutationFn: () => login({ email: email.trim(), password, remember }) })

  // Covers both "already signed in" and "just signed in".
  if (session) {
    return <Navigate to={from && canAccess(session.user.role, from) ? from : homeFor(session.user.role)} replace />
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    signIn.mutate()
  }

  const alert = formError(signIn.error)

  return (
    <AuthLayout
      footer={
        DEV_AUTOFILL ? (
          <button
            type="button"
            className="rounded tabular-nums"
            onClick={() => {
              setEmail(DEV_AUTOFILL!.email)
              setPassword(DEV_AUTOFILL!.password)
            }}
          >
            {APP_VERSION}
          </button>
        ) : (
          <span className="tabular-nums">{APP_VERSION}</span>
        )
      }
    >
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Sign in</h1>
      <p className="mt-2 text-sm text-slate-600">
        New to OmniServe?{' '}
        <Link to="/register" className="font-semibold text-brand hover:underline">
          Create a workspace
        </Link>
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5">
        <Field label="Email" type="email" name="email" required autoComplete="username" placeholder="you@restaurant.com" value={email} onChange={(event) => setEmail(event.target.value)} />
        <PasswordField
          label="Password"
          name="password"
          required
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          labelAction={
            <button type="button" onClick={() => setRecovering(true)} className="rounded text-sm font-medium text-brand hover:underline">
              Forgot password?
            </button>
          }
        />
        <label className="flex w-fit items-center gap-2.5 text-sm text-slate-700">
          <input type="checkbox" name="remember" checked={remember} onChange={(event) => setRemember(event.target.checked)} className="size-4 rounded border-slate-300 accent-brand" />
          Remember me
        </label>
        {alert && <FormAlert>{alert}</FormAlert>}
        <Button type="submit" className="w-full" loading={signIn.isPending}>
          Sign in
        </Button>
      </form>

      <Modal open={recovering} onClose={() => setRecovering(false)} label="Reset your password">
        <ForgotPassword initialEmail={email} onDone={() => setRecovering(false)} />
      </Modal>
    </AuthLayout>
  )
}

function ForgotPassword({ initialEmail, onDone }: { initialEmail: string; onDone: () => void }) {
  const [email, setEmail] = useState(initialEmail)
  const request = useMutation({ mutationFn: () => api.forgotPassword(email.trim()) })
  const alert = formError(request.error, ['email'])

  if (request.isSuccess) {
    return (
      <div className="p-6 sm:p-8">
        <MailCheck className="size-7 text-emerald-600" aria-hidden />
        <h2 className="mt-4 text-xl font-semibold text-slate-900">Check your inbox</h2>
        <p className="mt-2 text-sm text-slate-600">{request.data.message}</p>
        <Button variant="secondary" className="mt-6 w-full" onClick={onDone}>
          Back to sign in
        </Button>
      </div>
    )
  }

  return (
    <form
      className="space-y-5 p-6 sm:p-8"
      onSubmit={(event) => {
        event.preventDefault()
        request.mutate()
      }}
    >
      <div className="pr-8">
        <h2 className="text-xl font-semibold text-slate-900">Reset your password</h2>
        <p className="mt-2 text-sm text-slate-600">Enter your work email and we'll send you a link to choose a new password.</p>
      </div>
      <Field label="Email" type="email" required autoFocus autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} error={fieldError(request.error, 'email')} />
      {alert && <FormAlert>{alert}</FormAlert>}
      <Button type="submit" className="w-full" loading={request.isPending}>
        Send reset link
      </Button>
    </form>
  )
}
