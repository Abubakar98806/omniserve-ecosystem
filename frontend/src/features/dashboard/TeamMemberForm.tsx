import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { Button } from '../../components/ui/Button'
import { Field } from '../../components/ui/Field'
import { Select } from '../../components/ui/Select'
import { api, ApiError, type AuthContext } from '../../lib/api'
import { ROLE_TITLES } from '../../lib/roles'
import type { StaffRole, TeamMember } from '../../lib/types'

const ROLES: StaffRole[] = ['kitchen', 'rider', 'owner']

/** No letters or digits that are easy to mix up when read out loud. */
const LETTERS = 'abcdefghjkmnpqrstuvwxyz'
const DIGITS = '23456789'

/** Such as "kfwp-4827-mhtx": random, and short enough to read out. */
function suggestPassword(): string {
  const pick = (alphabet: string, count: number) => Array.from(crypto.getRandomValues(new Uint32Array(count)), (value) => alphabet[value % alphabet.length]).join('')

  return `${pick(LETTERS, 4)}-${pick(DIGITS, 4)}-${pick(LETTERS, 4)}`
}

export function TeamMemberForm({ auth, member, isYou, onSaved }: { auth: AuthContext; member: TeamMember | null; isYou: boolean; onSaved: (member: TeamMember) => void }) {
  const [form, setForm] = useState({ name: member?.name ?? '', email: member?.email ?? '', phone: member?.phone ?? '', password: '' })
  const [role, setRole] = useState<StaffRole>(member?.role ?? 'kitchen')

  const save = useMutation({
    mutationFn: () => {
      const details = { name: form.name.trim(), phone: form.phone.trim() || null, role }

      return member ? api.updateTeamMember(auth, member.id, details) : api.addTeamMember(auth, { ...details, email: form.email.trim(), password: form.password })
    },
    onSuccess: ({ data }) => onSaved(data),
  })

  const error = save.error instanceof ApiError ? save.error : null
  const bind = (name: keyof typeof form) => ({
    name,
    value: form[name],
    onChange: (event: { target: { value: string } }) => setForm((current) => ({ ...current, [name]: event.target.value })),
    error: error?.field(name),
  })

  return (
    <form
      className="flex min-h-0 flex-col"
      onSubmit={(event) => {
        event.preventDefault()
        save.mutate()
      }}
    >
      <div className="space-y-5 overflow-y-auto p-6">
        <h2 className="text-xl font-semibold text-slate-900">{member ? `Edit ${member.name}` : 'Add a team member'}</h2>
        <Field label="Name" required autoFocus maxLength={120} autoComplete="off" {...bind('name')} />
        <Field label="Email" type="email" required disabled={member !== null} maxLength={191} autoComplete="off" hint={member ? 'The sign-in email cannot be changed.' : 'They sign in with this.'} {...bind('email')} />
        <div className="grid gap-5 sm:grid-cols-2">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-slate-700">Role</span>
            <Select className="w-full" value={role} disabled={isYou} onChange={(event) => setRole(event.target.value as StaffRole)}>
              {ROLES.map((option) => (
                <option key={option} value={option}>
                  {ROLE_TITLES[option]}
                </option>
              ))}
            </Select>
            {error?.field('role') && <span className="mt-1.5 block text-xs text-rose-600">{error.field('role')}</span>}
          </label>
          <Field label="Phone (optional)" type="tel" maxLength={30} autoComplete="off" {...bind('phone')} />
        </div>
        {member && role !== member.role && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">Changing the role signs {member.name} out on every device.</p>}
        {!member && (
          <Field
            label="Password"
            required
            minLength={8}
            autoComplete="off"
            hint="At least 8 characters with a letter and a number. Pass it on to them yourself."
            labelAction={
              <button type="button" onClick={() => setForm((current) => ({ ...current, password: suggestPassword() }))} className="text-sm font-semibold text-brand hover:underline">
                Suggest one
              </button>
            }
            {...bind('password')}
          />
        )}
        {save.error && error?.status !== 422 && <p className="text-sm text-rose-600">{save.error.message}</p>}
      </div>
      <div className="border-t border-slate-100 p-4">
        <Button type="submit" className="w-full" loading={save.isPending}>
          {member ? 'Save changes' : 'Add member'}
        </Button>
      </div>
    </form>
  )
}
