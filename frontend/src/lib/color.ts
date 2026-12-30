/** Helpers for applying a tenant's primary_color safely. */

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i

export function normalizeHex(color: string | null | undefined, fallback: string): string {
  if (!color || !HEX.test(color)) {
    return fallback
  }

  const hex = color.replace('#', '')

  return `#${hex.length === 3 ? [...hex].map((c) => c + c).join('') : hex}`.toLowerCase()
}

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))

  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/** Black or white, whichever reads better on the given background. */
export function contrastText(hex: string): string {
  return luminance(hex) > 0.45 ? '#0f172a' : '#ffffff'
}
