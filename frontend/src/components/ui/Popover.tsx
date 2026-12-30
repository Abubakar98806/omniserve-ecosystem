import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { cn } from './cn'

/**
 * Button + floating panel. Closes on outside click and Escape.
 */
export function Popover({
  label,
  trigger,
  triggerClassName,
  panelClassName,
  dark = false,
  children,
}: {
  label: string
  trigger: ReactNode
  triggerClassName?: string
  panelClassName?: string
  dark?: boolean
  children: (close: () => void) => ReactNode
}) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const panelId = useId()

  useEffect(() => {
    if (!open) {
      return
    }

    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)

    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div ref={root} className="relative">
      <button ref={button} type="button" aria-label={label} aria-expanded={open} aria-controls={panelId} onClick={() => setOpen((value) => !value)} className={triggerClassName}>
        {trigger}
      </button>
      <div
        id={panelId}
        className={cn(
          'absolute top-full right-0 z-50 mt-2 origin-top-right rounded-xl border p-1.5 text-left',
          dark ? 'border-white/10 bg-slate-900 text-slate-200 shadow-2xl shadow-black/60' : 'border-slate-200/80 bg-white text-slate-700 shadow-raised',
          open ? 'block animate-pop-in' : 'hidden',
          panelClassName,
        )}
      >
        {children(() => setOpen(false))}
      </div>
    </div>
  )
}
