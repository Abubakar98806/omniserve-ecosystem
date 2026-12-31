import { ChevronDown } from 'lucide-react'
import type { SelectHTMLAttributes } from 'react'
import { cn } from './cn'

const SURFACES = {
  light: 'h-10 border-slate-200/80 bg-white text-slate-700 shadow-card hover:border-slate-300 focus:border-brand focus:ring-2 focus:ring-brand/20',
  dark: 'h-9 border-white/10 bg-night-raised text-slate-200 hover:border-white/25 focus:border-white/30',
}

export function Select({ className, children, surface = 'light', ...props }: SelectHTMLAttributes<HTMLSelectElement> & { surface?: keyof typeof SURFACES }) {
  return (
    <div className={cn('relative inline-flex', className)}>
      <select
        className={cn('w-full appearance-none rounded-lg border py-0 pr-9 pl-3 text-sm font-medium transition outline-none', SURFACES[surface])}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
    </div>
  )
}
