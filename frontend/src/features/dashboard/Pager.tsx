import { ChevronLeft, ChevronRight } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import type { Paginated } from '../../lib/types'

export function Pager({ meta, onPage }: { meta?: Paginated<unknown>['meta']; onPage: (page: number) => void }) {
  if (!meta || meta.total === 0) {
    return null
  }

  return (
    <footer className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-3 text-sm text-slate-500 tabular-nums">
      <span>
        {meta.from}–{meta.to} of {meta.total}
      </span>
      <div className="flex items-center gap-1">
        <Button variant="ghost" size="sm" disabled={meta.current_page <= 1} onClick={() => onPage(meta.current_page - 1)} icon={<ChevronLeft className="size-4" aria-hidden />}>
          Prev
        </Button>
        <span className="px-2">
          {meta.current_page} / {meta.last_page}
        </span>
        <Button variant="ghost" size="sm" disabled={meta.current_page >= meta.last_page} onClick={() => onPage(meta.current_page + 1)}>
          Next <ChevronRight className="size-4" aria-hidden />
        </Button>
      </div>
    </footer>
  )
}
