import { cn } from './ui/cn'

/** OmniServe platform mark + name. */
export function Wordmark({ dark = false }: { dark?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className="size-7 rounded-lg" />
      <span className={cn('text-[17px] font-semibold tracking-tight', dark ? 'text-white' : 'text-slate-900')}>OmniServe</span>
    </span>
  )
}
