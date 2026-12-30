import type { StreamMode } from '../hooks/useOrderStream'
import { cn } from './ui/cn'

const LABELS: Record<StreamMode, string> = {
  live: 'Live',
  connecting: 'Connecting…',
  polling: 'Auto-refresh',
}

export function StreamIndicator({ mode, dark = false }: { mode: StreamMode; dark?: boolean }) {
  return (
    <span
      aria-label={LABELS[mode]}
      title={mode === 'polling' ? 'Refreshing every 5 seconds.' : 'Orders appear the moment they are placed.'}
      className={cn(
        'inline-flex shrink-0 items-center gap-2 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ring-inset',
        dark ? 'bg-white/5 text-slate-300 ring-white/10' : 'bg-white text-slate-600 ring-slate-200',
      )}
    >
      <span className="relative flex size-2">
        {mode === 'live' && <span className="absolute inline-flex size-full animate-pulse-ring rounded-full bg-emerald-400" />}
        <span className={cn('relative inline-flex size-2 rounded-full', mode === 'live' ? 'bg-emerald-400' : mode === 'connecting' ? 'bg-amber-400' : 'bg-sky-400')} />
      </span>
      <span className="hidden sm:inline">{LABELS[mode]}</span>
    </span>
  )
}
