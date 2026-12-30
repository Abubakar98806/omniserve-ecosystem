import { useId, type InputHTMLAttributes, type ReactNode } from 'react'
import { cn } from './cn'

/** Labelled input with an inline error or hint. */
export function Field({
  label,
  error,
  hint,
  labelAction,
  suffix,
  className,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & { label: string; error?: string; hint?: string; labelAction?: ReactNode; suffix?: ReactNode }) {
  const id = useId()
  const note = error ?? hint

  return (
    <div className={className}>
      <div className="mb-1.5 flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-slate-700">
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        <input
          id={id}
          aria-invalid={Boolean(error)}
          aria-describedby={note ? `${id}-note` : undefined}
          className={cn(
            'h-10 w-full rounded-lg border bg-white px-3 text-sm text-slate-900 shadow-card transition outline-none placeholder:text-slate-400 focus:ring-2 disabled:bg-slate-50 disabled:text-slate-500',
            error ? 'border-rose-300 focus:border-rose-400 focus:ring-rose-100' : 'border-slate-200/80 hover:border-slate-300 focus:border-brand focus:ring-brand/20',
            Boolean(suffix) && 'pr-11',
          )}
          {...props}
        />
        {suffix && <div className="absolute inset-y-0 right-0 grid w-10 place-items-center">{suffix}</div>}
      </div>
      {note && (
        <p id={`${id}-note`} className={cn('mt-1.5 text-xs', error ? 'text-rose-600' : 'text-slate-500')}>
          {note}
        </p>
      )}
    </div>
  )
}
