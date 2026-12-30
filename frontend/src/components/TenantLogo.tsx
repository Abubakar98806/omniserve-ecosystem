import { useState } from 'react'
import { contrastText, normalizeHex } from '../lib/color'
import { PLATFORM_BRAND } from '../lib/config'
import { cn } from './ui/cn'

/** Tenant logo from logo_url, falling back to brand-coloured initials. */
export function TenantLogo({ name, logoUrl, color, className }: { name: string; logoUrl?: string | null; color?: string | null; className?: string }) {
  const [failed, setFailed] = useState(false)
  const initials = name
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

  if (logoUrl && !failed) {
    return <img src={logoUrl} alt={`${name} logo`} onError={() => setFailed(true)} className={cn('size-9 shrink-0 rounded-xl object-cover', className)} />
  }

  return (
    <span
      aria-label={`${name} logo`}
      style={color ? { backgroundColor: normalizeHex(color, PLATFORM_BRAND), color: contrastText(normalizeHex(color, PLATFORM_BRAND)) } : undefined}
      className={cn('grid size-9 shrink-0 place-items-center rounded-xl bg-brand text-sm font-bold text-brand-contrast', className)}
    >
      {initials}
    </span>
  )
}
