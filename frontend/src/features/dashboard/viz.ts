/**
 * Chart colours from the validated reference palette (dataviz skill).
 * Single-series charts use slot 1; tenant brand colours are not used for data
 * because some (e.g. red) collide with the reserved "critical" status meaning.
 */
export const VIZ = {
  series1: '#257de0',
  series1Muted: '#a9cbf2',
  series2: '#f47230',
  /** The same measure one period earlier: neutral and dashed, so it stays context. */
  previous: '#7c8ba1',
  grid: '#e2e8f0',
  axis: '#64748b',
  textPrimary: '#0f172a',
  textSecondary: '#64748b',
} as const

export const SUBSCRIPTION_TONE = { active: 'green', trialing: 'blue', past_due: 'amber', cancelled: 'red' } as const
