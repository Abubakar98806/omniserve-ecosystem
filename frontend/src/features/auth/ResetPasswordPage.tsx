import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { Button } from '../../components/ui/Button'
import { buttonClass } from '../../components/ui/button-styles'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { api } from '../../lib/api'
import { APP_VERSION, PLATFORM_BRAND } from '../../lib/config'
import { useToast } from '../../state/toast-context'
import { AuthLayout, FormAlert } from './AuthLayout'
import { fieldError, formError } from './auth-errors'
import { PasswordField } from './PasswordField'

/** Target of the link in the password reset email. */
export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const toast = useToast()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [mismatch, setMismatch] = useState(false)
  const token = params.get('token')
  const email = params.get('email')

  useBrandTheme(PLATFORM_BRAND, 'Choose a new password · OmniServe')

  const reset = useMutation({
    mutationFn: () => api.resetPassword({ token: token!, email: email!, password }),
    onSuccess: ({ message }) => {
      toast({ tone: 'success', title: message })
      navigate('/login', { replace: true })
    },
  })
  const alert = formError(reset.error, ['password'])

  return (
    <AuthLayout footer={<span className="tabular-nums">{APP_VERSION}</span>}>
      <h1 className="text-3xl font-semibold tracking-tight text-slate-900">Choose a new password</h1>
      {!token || !email ? (
        <>
          <p className="mt-2 text-sm text-slate-600">This link is incomplete. Request a new one from the sign-in page.</p>
          <Link to="/login" className={buttonClass('primary', 'md', 'mt-6 w-full')}>
            Go to sign in
          </Link>
        </>
      ) : (
        <form
          className="mt-8 space-y-5"
          onSubmit={(event) => {
            event.preventDefault()
            setMismatch(password !== confirmation)
            if (password === confirmation) {
              reset.mutate()
            }
          }}
        >
          <p className="-mt-6 text-sm text-slate-600">For {email}</p>
          <PasswordField
            label="New password"
            required
            minLength={8}
            autoComplete="new-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            error={fieldError(reset.error, 'password')}
            hint="At least 8 characters, with letters and numbers."
          />
          <PasswordField
            label="Repeat new password"
            required
            autoComplete="new-password"
            value={confirmation}
            onChange={(event) => setConfirmation(event.target.value)}
            error={mismatch ? "The passwords don't match." : undefined}
          />
          {alert && <FormAlert>{alert}</FormAlert>}
          <Button type="submit" className="w-full" loading={reset.isPending}>
            Save password
          </Button>
        </form>
      )}
    </AuthLayout>
  )
}
