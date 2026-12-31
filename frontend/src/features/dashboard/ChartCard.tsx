import { BarChart3, Table2 } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { Card, CardHeader } from '../../components/ui/Card'
import { cn } from '../../components/ui/cn'

export interface TableColumn<Row> {
  header: string
  cell: (row: Row) => ReactNode
  align?: 'left' | 'right'
}

/** A chart with a chart/table toggle so the data is never available by colour or hover alone. */
export function ChartCard<Row>({
  title,
  subtitle,
  icon,
  rows,
  columns,
  rowKey,
  children,
  legend,
  height = 260,
}: {
  title: string
  subtitle?: ReactNode
  icon?: ReactNode
  rows: Row[]
  columns: TableColumn<Row>[]
  rowKey: (row: Row) => string | number
  children: ReactNode
  legend?: { label: string; color: string; dashed?: boolean }[]
  height?: number
}) {
  const [view, setView] = useState<'chart' | 'table'>('chart')

  return (
    <Card>
      <CardHeader
        title={title}
        subtitle={subtitle}
        icon={icon}
        action={
          <div className="inline-flex rounded-lg bg-slate-100 p-0.5" role="group" aria-label={`${title} view`}>
            {(['chart', 'table'] as const).map((option) => (
              <button
                key={option}
                type="button"
                onClick={() => setView(option)}
                aria-pressed={view === option}
                aria-label={option === 'chart' ? 'Show chart' : 'Show table'}
                className={cn('rounded-md p-1.5 transition', view === option ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800')}
              >
                {option === 'chart' ? <BarChart3 className="size-4" /> : <Table2 className="size-4" />}
              </button>
            ))}
          </div>
        }
      />
      {legend && view === 'chart' && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1 px-5 pt-4 text-xs text-slate-600">
          {legend.map((series) => (
            <li key={series.label} className="flex items-center gap-2">
              <span className={cn('w-4 border-t-2', series.dashed && 'border-dashed')} style={{ borderColor: series.color }} aria-hidden />
              {series.label}
            </li>
          ))}
        </ul>
      )}
      <div className="p-4 sm:p-5" style={{ height: legend && view === 'chart' ? height - 32 : height }}>
        {view === 'chart' ? (
          children
        ) : (
          <div className="scrollbar-thin h-full overflow-auto">
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-white">
                <tr className="border-b border-slate-200/80 text-xs text-slate-500">
                  {columns.map((column) => (
                    <th key={column.header} className={cn('py-2 font-medium', column.align === 'right' ? 'text-right' : 'text-left')}>
                      {column.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={rowKey(row)} className="border-b border-slate-100 last:border-0">
                    {columns.map((column) => (
                      <td key={column.header} className={cn('py-1.5 text-slate-700 tabular-nums', column.align === 'right' ? 'text-right' : 'text-left')}>
                        {column.cell(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  )
}
