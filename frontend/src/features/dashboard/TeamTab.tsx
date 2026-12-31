import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bike, ChefHat, ShieldCheck, UserPlus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Avatar } from '../../components/Avatar'
import { Badge } from '../../components/ui/Badge'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { cn } from '../../components/ui/cn'
import { Modal } from '../../components/ui/Modal'
import { Skeleton } from '../../components/ui/Spinner'
import { Switch } from '../../components/ui/Switch'
import { api, ApiError, authKey, type AuthContext } from '../../lib/api'
import { formatDate, pluralize } from '../../lib/format'
import { ROLE_TITLES } from '../../lib/roles'
import type { StaffRole, TeamMember, Tenant } from '../../lib/types'
import { useSession } from '../../state/session-context'
import { useToast } from '../../state/toast-context'
import { TeamMemberForm } from './TeamMemberForm'

const ROLES: { role: StaffRole; icon: ReactNode; tone: 'violet' | 'amber' | 'blue'; access: string }[] = [
  { role: 'owner', icon: <ShieldCheck className="size-4" aria-hidden />, tone: 'violet', access: 'Sales, orders, menu, team, settings and the kitchen display.' },
  { role: 'kitchen', icon: <ChefHat className="size-4" aria-hidden />, tone: 'amber', access: 'The kitchen display, for every branch.' },
  { role: 'rider', icon: <Bike className="size-4" aria-hidden />, tone: 'blue', access: 'Deliveries that are ready, and their own on the road.' },
]

const TONES = Object.fromEntries(ROLES.map(({ role, tone }) => [role, tone])) as Record<StaffRole, 'violet' | 'amber' | 'blue'>

/** Staff accounts of the workspace. GET and POST /api/team, PATCH /api/team/{id}. */
export function TeamTab({ auth, tenant }: { auth: AuthContext; tenant: Tenant }) {
  const queryClient = useQueryClient()
  const toast = useToast()
  const { session } = useSession()
  /** null: closed. 'new': adding someone. */
  const [form, setForm] = useState<TeamMember | 'new' | null>(null)
  const queryKey = ['team', authKey(auth)]
  const query = useQuery({ queryKey, queryFn: () => api.team(auth) })
  const members = query.data?.data ?? []

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey })
    void queryClient.invalidateQueries({ queryKey: ['admin', 'tenants'] })
  }

  const access = useMutation({
    mutationFn: ({ member, is_active }: { member: TeamMember; is_active: boolean }) => api.updateTeamMember(auth, member.id, { is_active }),
    onSuccess: ({ data }) => toast({ tone: 'success', title: data.is_active ? `${data.name} can sign in again` : `${data.name} is signed out and switched off` }),
    onError: (error, { member }) => toast({ tone: 'error', title: `Couldn't change ${member.name}`, description: error instanceof ApiError ? (error.field('is_active') ?? error.message) : undefined }),
    onSettled: refresh,
  })

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
      <Card>
        <CardHeader
          title={query.data ? pluralize(members.length, 'person', 'people') : 'People'}
          subtitle={`Everyone with an account at ${tenant.name}.`}
          action={
            <Button onClick={() => setForm('new')} icon={<UserPlus className="size-4" aria-hidden />}>
              Add member
            </Button>
          }
        />
        {query.isLoading && <Skeleton className="m-5 h-40" />}
        {query.isError && <p className="px-5 py-6 text-sm text-rose-600">{query.error.message}</p>}
        <ul className="divide-y divide-slate-100">
          {members.map((member) => {
            const isYou = member.id === session?.user.id

            return (
              <li key={member.id} className={cn('flex flex-wrap items-center gap-x-4 gap-y-3 px-5 py-4 last:rounded-b-xl', !member.is_active && 'bg-slate-50/80')}>
                <span className={cn('flex min-w-0 flex-1 basis-60 items-center gap-3', !member.is_active && 'opacity-60')}>
                  <Avatar name={member.name} />
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                      <span className="truncate">{member.name}</span>
                      {isYou && <Badge>You</Badge>}
                    </span>
                    <span className="block truncate text-sm text-slate-500">{member.email}</span>
                  </span>
                </span>
                <span className="flex w-24">
                  <Badge tone={member.is_active ? TONES[member.role] : 'slate'}>{ROLE_TITLES[member.role]}</Badge>
                </span>
                <span className="w-40 text-sm text-slate-600 tabular-nums max-lg:hidden">{member.phone ?? '–'}</span>
                <span className="w-36 text-sm text-slate-500 max-2xl:hidden">Added {formatDate(member.added_at, tenant.timezone)}</span>
                <span className="ml-auto flex items-center gap-3">
                  <span className="w-12 text-right text-xs font-medium text-slate-600">{member.is_active ? 'Active' : 'Off'}</span>
                  <Switch
                    checked={member.is_active}
                    disabled={isYou || (access.isPending && access.variables.member.id === member.id)}
                    onChange={(is_active) => access.mutate({ member, is_active })}
                    label={`${member.name} can sign in`}
                  />
                  <Button variant="secondary" size="sm" onClick={() => setForm(member)} aria-label={`Edit ${member.name}`}>
                    Edit
                  </Button>
                </span>
              </li>
            )
          })}
        </ul>
      </Card>

      <Card>
        <CardHeader title="What each role opens" />
        <ul className="divide-y divide-slate-100">
          {ROLES.map(({ role, icon, access: opens }) => (
            <li key={role} className="flex gap-3 px-5 py-4 text-sm">
              <span className="mt-0.5 text-slate-400">{icon}</span>
              <span>
                <span className="font-semibold text-slate-900">{ROLE_TITLES[role]}</span>
                <span className="mt-0.5 block text-slate-600">{opens}</span>
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <Modal open={form !== null} onClose={() => setForm(null)} label={form === 'new' ? 'Add a team member' : 'Edit team member'}>
        {form && (
          <TeamMemberForm
            auth={auth}
            member={form === 'new' ? null : form}
            isYou={form !== 'new' && form.id === session?.user.id}
            onSaved={(member) => {
              toast({ tone: 'success', title: form === 'new' ? `${member.name} can sign in now` : `${member.name} saved` })
              setForm(null)
              refresh()
            }}
          />
        )}
      </Modal>
    </div>
  )
}
