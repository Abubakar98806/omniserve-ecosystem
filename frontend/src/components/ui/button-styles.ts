import { cn } from './cn'

export type ButtonVariant = 'brand' | 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark' | 'light'
export type ButtonSize = 'sm' | 'md' | 'lg' | 'xl'

const VARIANTS: Record<ButtonVariant, string> = {
  brand: 'bg-brand text-brand-contrast shadow-sm hover:brightness-110 focus-visible:outline-brand',
  primary: 'bg-slate-900 text-white shadow-sm hover:bg-slate-800 focus-visible:outline-slate-900',
  secondary: 'border border-slate-200/80 bg-white text-slate-700 shadow-card hover:border-slate-300 hover:bg-slate-50 focus-visible:outline-slate-400',
  ghost: 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-slate-400',
  danger: 'bg-rose-600 text-white shadow-sm hover:bg-rose-500 focus-visible:outline-rose-600',
  dark: 'border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 focus-visible:outline-white/40',
  light: 'bg-white text-slate-900 shadow-sm hover:bg-slate-100 focus-visible:outline-white',
}

const SIZES: Record<ButtonSize, string> = {
  sm: 'h-8 gap-1.5 rounded-lg px-3 text-xs',
  md: 'h-10 gap-2 rounded-lg px-4 text-sm',
  lg: 'h-12 gap-2 rounded-xl px-5 text-base',
  xl: 'h-14 gap-2.5 rounded-xl px-6 text-lg',
}

/** Button look for <button> and for links that act as buttons. */
export function buttonClass(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', className?: string): string {
  return cn(
    'inline-flex shrink-0 items-center justify-center font-semibold whitespace-nowrap transition duration-150 select-none enabled:active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
    VARIANTS[variant],
    SIZES[size],
    className,
  )
}
