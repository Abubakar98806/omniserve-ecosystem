import { cn } from './ui/cn'

export function Avatar({ name, dark = false }: { name: string; dark?: boolean }) {
  const initials = name
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  return (
    <span aria-hidden className={cn('grid size-8 shrink-0 place-items-center rounded-full text-xs font-semibold', dark ? 'bg-white/15 text-white' : 'bg-slate-900 text-white')}>
      {initials}
    </span>
  )
}
