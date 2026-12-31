import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMoney, formatShortDate } from '../../lib/format'
import type { AnalyticsOverview } from '../../lib/types'
import { VIZ } from './viz'

const axisProps = {
  tickLine: false,
  axisLine: false,
  tick: { fill: VIZ.axis, fontSize: 12 },
} as const

function TooltipBox({ title, lines }: { title: string; lines: { label: string; value: string }[] }) {
  return (
    <div className="rounded-lg border border-slate-200/80 bg-white px-3 py-2 shadow-lg shadow-slate-900/10">
      <p className="text-xs font-semibold text-slate-900">{title}</p>
      {lines.map((line) => (
        <p key={line.label} className="mt-0.5 flex items-center justify-between gap-4 text-xs text-slate-600">
          <span>{line.label}</span>
          <span className="font-semibold text-slate-900 tabular-nums">{line.value}</span>
        </p>
      ))}
    </div>
  )
}

type DayRow = AnalyticsOverview['revenue_by_day'][number]
type HourRow = AnalyticsOverview['peak_hours']['hours'][number]

/** Revenue per day as an area, over a dashed line for the same days one period earlier. The card's legend names both. */
export function RevenueTrendChart({ data, currency, previousLabel }: { data: DayRow[]; currency: string; previousLabel: string }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 220 }}>
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={VIZ.series1} stopOpacity={0.22} />
            <stop offset="100%" stopColor={VIZ.series1} stopOpacity={0.02} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke={VIZ.grid} />
        <XAxis dataKey="date" tickFormatter={formatShortDate} {...axisProps} />
        <YAxis width={64} tickFormatter={(value: number) => formatMoney(value, currency, true)} {...axisProps} />
        <Tooltip
          cursor={{ stroke: VIZ.axis, strokeDasharray: '3 3' }}
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as DayRow | undefined
            return active && row ? (
              <TooltipBox
                title={formatShortDate(row.date)}
                lines={[
                  { label: 'Revenue', value: formatMoney(row.revenue, currency) },
                  { label: previousLabel, value: formatMoney(row.previous_revenue, currency) },
                  { label: 'Orders', value: String(row.orders) },
                ]}
              />
            ) : null
          }}
        />
        <Area isAnimationActive={false} type="monotone" dataKey="previous_revenue" stroke={VIZ.previous} strokeWidth={2} strokeDasharray="4 4" fill="none" activeDot={{ r: 4, strokeWidth: 2, stroke: '#fff' }} />
        <Area isAnimationActive={false} type="monotone" dataKey="revenue" stroke={VIZ.series1} strokeWidth={2} fill="url(#revenue-fill)" activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}

/** Orders per day: used in the cross-tenant view, where revenue mixes currencies. */
export function OrdersByDayChart({ data }: { data: DayRow[] }) {
  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 220 }}>
      <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid vertical={false} stroke={VIZ.grid} />
        <XAxis dataKey="date" tickFormatter={formatShortDate} {...axisProps} />
        <YAxis width={40} allowDecimals={false} {...axisProps} />
        <Tooltip
          cursor={{ fill: 'rgb(148 163 184 / 0.12)' }}
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as DayRow | undefined
            return active && row ? <TooltipBox title={formatShortDate(row.date)} lines={[{ label: 'Orders', value: String(row.orders) }]} /> : null
          }}
        />
        <Bar isAnimationActive={false} dataKey="orders" fill={VIZ.series1} radius={[4, 4, 0, 0]} maxBarSize={36} />
      </BarChart>
    </ResponsiveContainer>
  )
}

/** Orders per local hour; the peak hour is emphasised and direct-labelled. */
export function PeakHoursChart({ data, peakHour, currency }: { data: HourRow[]; peakHour: number | null; currency: string | null }) {
  const firstActive = data.findIndex((row) => row.orders > 0)
  const lastActive = data.length - 1 - [...data].reverse().findIndex((row) => row.orders > 0)
  const visible = firstActive === -1 ? data : data.slice(Math.max(0, firstActive - 1), Math.min(data.length, lastActive + 2))

  return (
    <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 600, height: 220 }}>
      <BarChart data={visible} margin={{ top: 22, right: 8, bottom: 0, left: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke={VIZ.grid} />
        <XAxis dataKey="label" interval="preserveStartEnd" {...axisProps} />
        <YAxis width={32} allowDecimals={false} {...axisProps} />
        <Tooltip
          cursor={{ fill: 'rgb(148 163 184 / 0.12)' }}
          content={({ active, payload }) => {
            const row = payload?.[0]?.payload as HourRow | undefined
            return active && row ? (
              <TooltipBox
                title={`${row.label} – ${String((row.hour + 1) % 24).padStart(2, '0')}:00`}
                lines={[
                  { label: 'Orders', value: String(row.orders) },
                  ...(currency ? [{ label: 'Revenue', value: formatMoney(row.revenue, currency) }] : []),
                ]}
              />
            ) : null
          }}
        />
        <Bar isAnimationActive={false} dataKey="orders" radius={[4, 4, 0, 0]}>
          {visible.map((row) => (
            <Cell key={row.hour} fill={row.hour === peakHour ? VIZ.series1 : VIZ.series1Muted} />
          ))}
          <LabelList
            dataKey="orders"
            position="top"
            content={({ x, y, width, index }) => {
              const row = typeof index === 'number' ? visible[index] : undefined
              if (!row || row.hour !== peakHour) return null
              return (
                <text x={Number(x) + Number(width) / 2} y={Number(y) - 6} textAnchor="middle" fontSize={11} fontWeight={600} fill={VIZ.textPrimary}>
                  Peak
                </text>
              )
            }}
          />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  )
}
