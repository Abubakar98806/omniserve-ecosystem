import { ChevronDown } from 'lucide-react'
import type { SelectHTMLAttributes } from 'react'
import { cn } from './cn'

export function Select({ className, children, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <div className={cn('relative inline-flex', className)}>
      <select
        className="h-10 w-full appearance-none rounded-lg border border-slate-200/80 bg-white py-0 pr-9 pl-3 text-sm font-medium text-slate-700 shadow-card transition outline-none hover:border-slate-300 focus:border-brand focus:ring-2 focus:ring-brand/20"
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-slate-400" aria-hidden />
    </div>
  )
}
