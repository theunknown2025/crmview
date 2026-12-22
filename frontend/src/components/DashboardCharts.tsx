import type { MeterRow, Segment, WeekPoint } from '@/lib/dashboardStats'

export function DonutChart({
  segments,
  center,
  caption,
}: {
  segments: Segment[]
  center: string
  caption: string
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0)
  const radius = 42
  const circumference = 2 * Math.PI * radius
  let offset = 0
  const drawn = segments.filter((segment) => segment.value > 0)
  const gap = drawn.length > 1 ? 2 : 0

  return (
    <div className="donut-layout">
      <div className="donut-chart" role="img" aria-label={caption}>
        <svg viewBox="0 0 120 120">
          <circle cx="60" cy="60" r={radius} fill="none" stroke="#efe8dc" strokeWidth="14" />
          {total > 0
            ? drawn.map((segment) => {
                const raw = (segment.value / total) * circumference
                const length = Math.max(0, raw - gap)
                const node = (
                  <circle
                    key={segment.label}
                    cx="60"
                    cy="60"
                    r={radius}
                    fill="none"
                    stroke={segment.color}
                    strokeWidth="14"
                    strokeDasharray={`${length} ${circumference - length}`}
                    strokeDashoffset={-offset}
                    transform="rotate(-90 60 60)"
                  />
                )
                offset += raw
                return node
              })
            : null}
        </svg>
        <div className="donut-center">
          <strong>{center}</strong>
          <span>{caption}</span>
        </div>
      </div>
      <ChartLegend segments={segments} />
    </div>
  )
}

export function ChartLegend({ segments }: { segments: Segment[] }) {
  return (
    <ul className="chart-legend">
      {segments.map((segment) => (
        <li key={segment.label}>
          <i className="swatch" style={{ background: segment.color }} />
          <span>{segment.label}</span>
          <b>{segment.value}</b>
        </li>
      ))}
    </ul>
  )
}

export function SplitBar({ segments }: { segments: Segment[] }) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0)
  return (
    <div>
      <div className="split-bar" role="img" aria-label="Répartition">
        {total === 0 ? <span style={{ width: '100%', background: '#efe8dc' }} /> : null}
        {segments
          .filter((segment) => segment.value > 0)
          .map((segment) => (
            <span
              key={segment.label}
              style={{ width: `${(segment.value / (total || 1)) * 100}%`, background: segment.color }}
              title={`${segment.label}: ${segment.value}`}
            />
          ))}
      </div>
      <ChartLegend segments={segments} />
    </div>
  )
}

export function MeterList({ rows, empty }: { rows: MeterRow[]; empty?: string }) {
  if (rows.length === 0) {
    return <p className="muted">{empty || 'Aucune donnée pour le moment.'}</p>
  }
  return (
    <div className="meter-list">
      {rows.map((row) => {
        const max = row.max || 0
        const width = max ? Math.min(100, Math.round((row.value / max) * 100)) : 0
        return (
          <div key={row.label} className="meter">
            <div className="meter-top">
              <span>{row.label}</span>
              <strong>{row.detail ?? `${width}%`}</strong>
            </div>
            <div
              className="bar-track"
              role="progressbar"
              aria-valuenow={row.value}
              aria-valuemin={0}
              aria-valuemax={max}
              aria-label={row.label}
            >
              <div className="bar-fill" style={{ width: `${width}%`, background: row.color || 'var(--accent)' }} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function ColumnChart({ points, caption }: { points: WeekPoint[]; caption: string }) {
  const max = Math.max(1, ...points.map((point) => point.value))
  return (
    <div className="vbars" aria-label={caption}>
      {points.map((point) => (
        <div className="vbar" key={point.label}>
          <span className="vbar-value">{point.value}</span>
          <div className="vbar-plot">
            <div className="vbar-col" style={{ height: `${Math.max(point.value ? 8 : 3, (point.value / max) * 100)}%` }} />
          </div>
          <span>{point.label}</span>
        </div>
      ))}
    </div>
  )
}
