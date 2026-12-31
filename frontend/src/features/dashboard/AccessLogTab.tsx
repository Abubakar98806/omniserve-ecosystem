import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Card, CardHeader } from '../../components/ui/Card'
import { EmptyState } from '../../components/ui/EmptyState'
import { Skeleton } from '../../components/ui/Spinner'
import { api, authKey, type AuthContext } from '../../lib/api'
import { formatTimestamp } from '../../lib/format'
import { ROLE_TITLES } from '../../lib/roles'
import type { AuditEntry } from '../../lib/types'
import { Pager } from './Pager'

const EVENTS: Record<string, string> = {
  'impersonation.started': 'Impersonation started',
  'impersonation.stopped': 'Impersonation ended',
  'workspace.registered': 'Workspace created',
  'workspace.updated': 'Workspace settings changed',
  'branch.updated': 'Branch changed',
  'menu-item.created': 'Menu item added',
  'menu-item.updated': 'Menu item changed',
  'team.member-added': 'Team member added',
  'team.member-updated': 'Team member changed',
  'orders.exported': 'Orders exported',
  'password.reset': 'Password reset',
}

function detail({ metadata }: AuditEntry): string | null {
  const fields = metadata?.fields

  return Array.isArray(fields) ? fields.map((field) => String(field).replaceAll('_', ' ')).join(', ') : null
}

/** Super admin only: security events across every workspace. */
export function AccessLogTab({ auth }: { auth: AuthContext }) {
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ['admin', 'audit-logs', authKey(auth), page],
    queryFn: () => api.auditLogs(auth, page),
    placeholderData: keepPreviousData,
  })

  return (
    <Card>
      <CardHeader title="Access log" subtitle="Impersonation, password resets and configuration changes across every workspace" icon={<ShieldCheck className="size-4" />} />
      {query.isError && <p className="px-5 py-6 text-sm text-rose-600">{query.error.message}</p>}
      {query.isLoading && <Skeleton className="m-5 h-48" />}
      {query.data?.data.length === 0 && <EmptyState title="Nothing recorded yet" description="Events appear here as they happen." />}
      {query.data && query.data.data.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs text-slate-500">
                <th className="px-5 py-2.5 font-medium">Time</th>
                <th className="px-3 py-2.5 font-medium">Event</th>
                <th className="px-3 py-2.5 font-medium">Account</th>
                <th className="px-3 py-2.5 font-medium">Workspace</th>
                <th className="px-5 py-2.5 font-medium">IP address</th>
              </tr>
            </thead>
            <tbody>
              {query.data.data.map((entry) => (
                <tr key={entry.id} className="border-b border-slate-100 last:border-0">
                  <td className="px-5 py-3 whitespace-nowrap text-slate-600 tabular-nums">{formatTimestamp(entry.at)}</td>
                  <td className="px-3 py-3">
                    <span className="font-medium text-slate-900">{EVENTS[entry.event] ?? entry.event}</span>
                    {detail(entry) && <span className="block text-xs text-slate-500">{detail(entry)}</span>}
                  </td>
                  <td className="px-3 py-3 text-slate-700">
                    {entry.actor ? `${entry.actor.name} (${ROLE_TITLES[entry.actor.role]})` : '–'}
                    {entry.impersonator && <span className="block text-xs text-amber-700">Impersonated by {entry.impersonator.name}</span>}
                  </td>
                  <td className="px-3 py-3 text-slate-600">{entry.tenant?.name ?? 'Platform'}</td>
                  <td className="px-5 py-3 text-slate-600 tabular-nums">{entry.ip_address ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager meta={query.data?.meta} onPage={setPage} />
    </Card>
  )
}
