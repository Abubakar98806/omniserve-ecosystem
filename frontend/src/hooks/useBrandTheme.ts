import { useEffect } from 'react'
import { contrastText, normalizeHex } from '../lib/color'
import { PLATFORM_BRAND } from '../lib/config'

/** Applies the tenant's primary_color to the --brand CSS variables (bg-brand, text-brand, ...). */
export function useBrandTheme(color: string | null | undefined, title?: string): void {
  const hex = normalizeHex(color, PLATFORM_BRAND)

  useEffect(() => {
    const root = document.documentElement
    root.style.setProperty('--brand', hex)
    root.style.setProperty('--brand-contrast', contrastText(hex))
  }, [hex])

  useEffect(() => {
    if (title) {
      document.title = title
    }
  }, [title])
}
