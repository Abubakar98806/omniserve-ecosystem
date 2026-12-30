import { createContext, useContext } from 'react'

export type ToastTone = 'success' | 'error' | 'info' | 'warning'

export interface ToastInput {
  tone?: ToastTone
  title: string
  description?: string
}

export interface ToastItem extends Required<Omit<ToastInput, 'description'>> {
  id: number
  description?: string
}

export const ToastContext = createContext<((toast: ToastInput) => void) | null>(null)

export function useToast(): (toast: ToastInput) => void {
  const push = useContext(ToastContext)

  if (!push) {
    throw new Error('useToast must be used inside <ToastProvider>')
  }

  return push
}
