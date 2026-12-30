import { useMutation } from '@tanstack/react-query'
import { Search, UserRoundCog } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Avatar } from '../../components/Avatar'
import { Button } from '../../components/ui/Button'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { homeFor, ROLE_TITLES } from '../../lib/roles'
import type { AdminTenant } from '../../lib/types'
import { useSession } from '../../state/session-context'
import { useToast } from '../../state/toast-context'

/** Super admin only: every workspace member, with sign-in on their behalf for support. */
export function TeamAccess({ workspaces }: { workspaces: AdminTenant[] }) {
  const { impersonate } = useSession()
  const navigate = useNavigate()
  const toast = useToast()
  const [search, setSearch] = useState('')

  const start = useMutation({
    mutationFn: impersonate,
    onSuccess: (session) => navigate(homeFor(session.user.role)),
    onError: (error) => toast({ tone: 'error', title: "Couldn't start impersonation", description: error.message }),
  })

  const term = search.trim().toLowerCase()
  const members = workspaces
    .flatMap((workspace) => workspace.users.map((user) => ({ ...user, workspace: workspace.name })))
    .filter((member) => `${member.name} ${member.email} ${member.workspace} ${ROLE_TITLES[member.role]}`.toLowerCase().includes(term))

  return (
    <Card>
      <CardHeader
        title="Team access"
        subtitle="Impersonation is limited to 60 minutes and every use is recorded in the access log."
        action={
          <label className="relative shrink-0">
            <span className="sr-only">Search people</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search people"
              className="h-9 w-40 rounded-lg border border-slate-200/80 bg-white pr-3 pl-9 text-sm shadow-card outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 sm:w-56"
            />
          </label>
        }
      />
      {members.length === 0 ? (
        <EmptyState title="No one matches that search" />
      ) : (
        <ul className="scrollbar-thin max-h-[28rem] divide-y divide-slate-100 overflow-y-auto">
          {members.map((member) => (
            <li key={member.id} className="flex items-center gap-3 px-5 py-3">
              <Avatar name={member.name} />
              <div className="min-w-0 flex-1 sm:grid sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_6rem] sm:items-center sm:gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{member.name}</p>
                  <p className="truncate text-xs text-slate-500">{member.email}</p>
                </div>
                <p className="truncate text-xs text-slate-600 sm:text-sm">{member.workspace}</p>
                <p className="text-xs text-slate-600 sm:text-sm">{ROLE_TITLES[member.role]}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                aria-label={`Impersonate ${member.name}`}
                loading={start.isPending && start.variables === member.id}
                disabled={start.isPending}
                icon={<UserRoundCog className="size-3.5" aria-hidden />}
                onClick={() => start.mutate(member.id)}
              >
                Impersonate
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
