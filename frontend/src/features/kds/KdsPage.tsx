import { AlertTriangle, Maximize2, Minimize2, ServerCrash } from 'lucide-react'
import { useEffect, useState } from 'react'
import { StreamIndicator } from '../../components/StreamIndicator'
import { WorkHeader } from '../../components/WorkHeader'
import { Button } from '../../components/ui/Button'
import { Spinner } from '../../components/ui/Spinner'
import { useActiveTenant } from '../../hooks/useActiveTenant'
import { useBrandTheme } from '../../hooks/useBrandTheme'
import { useNow } from '../../hooks/useNow'
import { useSession } from '../../state/session-context'
import { KdsColumns } from './KdsColumns'
import { stageElapsedSeconds } from './kds-utils'
import { useKdsBoard } from './useKdsBoard'

export default function KdsPage() {
  const { session, auth } = useSession()
  const { tenant, realtime } = useActiveTenant()
  const [branchId, setBranchId] = useState<number | null>(null)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const board = useKdsBoard({ auth, tenantId: tenant?.id ?? session?.tenant?.id, realtime, branchId })
  const now = useNow(1000)

  useBrandTheme(tenant?.branding.primary_color, tenant ? `Kitchen Display · ${tenant.name}` : 'Kitchen Display')

  useEffect(() => {
    const sync = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', sync)

    return () => document.removeEventListener('fullscreenchange', sync)
  }, [])

  const toggleFullscreen = () => {
    if (document.fullscreenElement) {
      void document.exitFullscreen()
    } else {
      void document.documentElement.requestFullscreen?.().catch(() => undefined)
    }
  }

  const counts = board.data?.meta.counts
  const data = board.data
  const lateCount = data ? Object.values(data.data).flat().filter((order) => stageElapsedSeconds(order, now, data.skewMs) > order.timer.target_seconds).length : 0
  const branches = tenant?.branches ?? []
  const clock = new Intl.DateTimeFormat(undefined, { timeZone: tenant?.timezone, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(now)

  return (
    <div className="flex min-h-app flex-col bg-night text-slate-100 [color-scheme:dark] md:h-app">
      <WorkHeader tenant={tenant} title="Kitchen Display" dark>
        <span className="hidden text-lg font-semibold text-white tabular-nums md:inline">{clock}</span>
        <StreamIndicator mode={board.mode} dark />
      </WorkHeader>

      <div className="flex flex-wrap items-center gap-3 px-4 pt-3 sm:px-6 sm:pt-4">
        <p className="text-sm text-slate-300 tabular-nums">{counts ? `${counts.pending} new · ${counts.preparing} preparing · ${counts.ready} ready` : 'Loading tickets…'}</p>
        {lateCount > 0 && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/15 px-3 py-1 text-xs font-semibold text-rose-300 tabular-nums ring-1 ring-rose-500/30">
            <AlertTriangle className="size-3.5" aria-hidden />
            {lateCount} running late
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          {branches.length > 1 && (
            <select
              aria-label="Filter by branch"
              value={branchId ?? ''}
              onChange={(event) => setBranchId(event.target.value ? Number(event.target.value) : null)}
              className="h-9 rounded-lg border border-white/10 bg-night-raised px-3 text-sm font-medium text-slate-200 outline-none focus:border-white/30"
            >
              <option value="">All branches</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Exit full screen' : 'Full screen'}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-white/10 bg-night-raised px-3 text-sm font-medium text-slate-200 transition-colors hover:border-white/25"
          >
            {isFullscreen ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit full screen' : 'Full screen'}</span>
          </button>
        </div>
      </div>

      <main className="flex min-h-0 flex-1 flex-col p-3 sm:p-4 sm:px-6">
        {board.data && session ? (
          <KdsColumns
            data={board.data}
            timeZone={tenant?.timezone}
            role={session.user.role}
            busyIds={board.busyIds}
            onTransition={board.transition}
          />
        ) : board.query.isError ? (
          <div className="m-auto flex flex-col items-center gap-3 text-center">
            <ServerCrash className="size-10 text-rose-400" aria-hidden />
            <p className="font-semibold">Couldn't load the kitchen board</p>
            <p className="max-w-sm text-sm text-slate-400">{board.query.error.message}</p>
            <Button variant="dark" onClick={() => void board.query.refetch()}>
              Try again
            </Button>
          </div>
        ) : (
          <Spinner className="m-auto text-slate-400" label="Loading tickets" />
        )}
      </main>
    </div>
  )
}
