import { useEffect, useRef, useState } from 'react'
import { toYmd } from '../../../components/ui/dateRange.ts'
import type { SalesOverview, SalesTrendPoint } from '../../../lib/api/salesOverview.ts'
import { storeToday } from '../../../lib/storeTime.ts'
import {
  formatCompactMoney,
  formatCount,
  formatMoney,
  formatPeriod,
  formatPointName,
  formatTick,
  niceTicks,
} from '../utils/format.ts'
import { CARD, CardTitle } from './AnalyticsCard.tsx'

const MEASURES = [
  { key: 'revenue', label: 'Revenue' },
  { key: 'orders', label: 'Orders' },
  { key: 'units_sold', label: 'Units' },
] as const

type Measure = (typeof MEASURES)[number]['key']

/** The words for each grouping the API can answer with. */
const STEP_WORDS: Record<string, string> = {
  day: 'Daily',
  week: 'Weekly',
  month: 'Monthly',
}
const PERIOD_WORDS: Record<string, string> = { day: 'day', week: 'week', month: 'month' }

// The top leaves room for the best column's figure.
const PAD = { top: 22, right: 10, bottom: 28, left: 50 }
/** The least room a date under the axis needs. */
const TICK_ROOM = 64
/** A column is never wider than this, however few there are. */
const MAX_COLUMN = 34
/** About half the width of the figure written above the best column. */
const BEST_LABEL_HALF = 38

/** A column standing on the baseline: rounded at its top, square where it meets the axis. */
function columnPath(left: number, top: number, width: number, base: number): string {
  const radius = Math.max(0, Math.min(4, width / 2, base - top))
  return `M${left},${base} V${top + radius} Q${left},${top} ${left + radius},${top} H${
    left + width - radius
  } Q${left + width},${top} ${left + width},${top + radius} V${base} Z`
}

/** One figure of the row above the chart. */
function Stat({ name, value, note }: { name: string; value: string; note?: string }) {
  return (
    <div className="border-border flex min-w-0 flex-col border-l pl-3 first:border-l-0 first:pl-0">
      <dt className="text-text-muted text-[0.68rem] font-semibold tracking-wide uppercase">
        {name}
      </dt>
      <dd className="m-0 flex flex-wrap items-baseline gap-x-1.5">
        <span className="text-text text-[1.1rem] leading-tight font-bold">{value}</span>
        {note && <span className="text-text-muted text-[0.72rem]">{note}</span>}
      </dd>
    </div>
  )
}

/** The box's size, so the chart is drawn at its real size (text never stretches). */
function useSize() {
  const ref = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ width: 720, height: 240 })
  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') return undefined
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect
      if (width > 0 && height > 0) setSize({ width, height })
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return [ref, size] as const
}

/**
 * Sales over time, as **columns** (each day, week or month is its own amount, so nothing is drawn
 * between them): one measure at a time on one scale (revenue, orders or units — never two scales
 * on one chart). Above it, the period's total, the average per day / week / month and the best
 * one; on it, the best column darker with its figure. Today's column is
 * faded while the day isn't over. Point at a column, or focus the chart and use the arrow keys
 * (Home / End too), for every figure of that period. The same figures follow as a table for
 * screen readers.
 */
export function SalesChart({ overview }: { overview: SalesOverview }) {
  const [measure, setMeasure] = useState<Measure>('revenue')
  const [active, setActive] = useState<number | null>(null)
  const [box, { width, height }] = useSize()

  const { trend, period } = overview
  // Both come from the answer; neither is guessed when it is missing.
  const { currency } = overview
  const groupBy = period.group_by ?? ''
  const step = STEP_WORDS[groupBy] ?? ''
  const label = MEASURES.find((item) => item.key === measure)!.label

  const plotWidth = Math.max(1, width - PAD.left - PAD.right)
  const plotHeight = Math.max(1, height - PAD.top - PAD.bottom)
  const values = trend.map((point) => point[measure])
  const ticks = niceTicks(Math.max(0, ...values), 4, measure !== 'revenue')
  const top = ticks[ticks.length - 1]
  const base = PAD.top + plotHeight
  const y = (value: number) => PAD.top + plotHeight * (1 - Math.max(0, value) / top)
  // Each period has an equal slot; its column sits in the middle with a gap beside it.
  const slot = plotWidth / Math.max(1, trend.length)
  const columnWidth = Math.max(
    1,
    Math.min(MAX_COLUMN, slot - Math.max(slot > 4 ? 2 : 0.5, slot * 0.28)),
  )
  const x = (index: number) => PAD.left + slot * (index + 0.5)
  const every = Math.max(
    1,
    Math.ceil(trend.length / Math.floor(plotWidth / TICK_ROOM || 1)),
  )
  // The best period and the average (a figure above the chart) only mean something with more
  // than one period.
  const highest = Math.max(0, ...values)
  const bestIndex = trend.length > 1 && highest > 0 ? values.indexOf(highest) : -1
  const average =
    trend.length > 1 ? values.reduce((sum, value) => sum + value, 0) / trend.length : 0
  const per = PERIOD_WORDS[groupBy] ?? 'period'
  /** "Daily revenue", or just "Revenue" when the answer names no grouping. */
  const series = step ? `${step} ${label.toLowerCase()}` : label

  const money = (value: number) => formatMoney(value, currency)
  const today = toYmd(storeToday())
  const shown: SalesTrendPoint | null = active === null ? null : (trend[active] ?? null)
  const isToday = (point: SalesTrendPoint) =>
    groupBy === 'day' && point.period_start === today

  /** A figure of the chosen measure, in words; an average may have one decimal. */
  const figure = (value: number) =>
    measure === 'revenue' ? money(value) : formatCount(Math.round(value * 10) / 10)

  function pointAt(clientX: number, left: number) {
    if (!trend.length) return
    const index = Math.floor((clientX - left - PAD.left) / slot)
    setActive(Math.min(trend.length - 1, Math.max(0, index)))
  }

  return (
    <section
      aria-label="Sales over time"
      className={`${CARD} relative flex min-w-0 flex-col p-4`}
    >
      <CardTitle
        title="Sales over time"
        note={`${series}, ${formatPeriod(period.date_from, period.date_to)}`}
      >
        <div
          role="group"
          aria-label="Chart shows"
          className="border-border bg-surface flex gap-1 rounded-lg border p-1"
        >
          {MEASURES.map((item) => (
            <button
              key={item.key}
              type="button"
              aria-pressed={measure === item.key}
              onClick={() => setMeasure(item.key)}
              className={`cursor-pointer rounded-md border-none px-3 py-1 text-[0.76rem] font-semibold transition-colors ${
                measure === item.key
                  ? 'bg-accent text-accent-contrast'
                  : 'text-text-muted hover:text-text bg-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </CardTitle>

      {trend.length > 0 && (
        <dl className="mt-3 mb-0 grid grid-cols-1 gap-y-2 sm:grid-cols-3 sm:gap-x-3">
          <Stat
            name={`Total ${label.toLowerCase()}`}
            value={figure(overview.totals[measure])}
          />
          <Stat
            name={`Average per ${per}`}
            value={trend.length > 1 ? figure(average) : '—'}
          />
          <Stat
            name={`Best ${per}`}
            value={bestIndex >= 0 ? figure(highest) : '—'}
            note={
              bestIndex >= 0
                ? formatPointName(trend[bestIndex].period_start, groupBy)
                : undefined
            }
          />
        </dl>
      )}

      <div
        ref={box}
        className="relative mt-2 h-60 w-full xl:h-auto xl:min-h-40 xl:flex-1"
      >
        {trend.length === 0 ? (
          <p className="text-text-muted m-0 py-16 text-center text-[0.85rem]">
            There are no sales to chart for this period.
          </p>
        ) : (
          <svg
            width={width}
            height={height}
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label={`${label} chart. Use the left and right arrow keys to read each point.`}
            tabIndex={0}
            className="focus-visible:outline-accent absolute inset-0 block max-w-full touch-pan-y rounded-lg focus-visible:outline-2"
            onPointerMove={(event) =>
              pointAt(event.clientX, event.currentTarget.getBoundingClientRect().left)
            }
            onPointerDown={(event) =>
              pointAt(event.clientX, event.currentTarget.getBoundingClientRect().left)
            }
            onPointerLeave={() => setActive(null)}
            onFocus={() => setActive((current) => current ?? trend.length - 1)}
            onBlur={() => setActive(null)}
            onKeyDown={(event) => {
              if (event.key === 'Home' || event.key === 'End') {
                event.preventDefault()
                setActive(event.key === 'Home' ? 0 : trend.length - 1)
                return
              }
              if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
              event.preventDefault()
              const move = event.key === 'ArrowLeft' ? -1 : 1
              setActive((current) =>
                Math.min(
                  trend.length - 1,
                  Math.max(0, (current ?? trend.length - 1) + move),
                ),
              )
            }}
          >
            {/* The slot being read is shaded, so a thin or empty column is still easy to see. */}
            {active !== null && trend[active] && (
              <rect
                x={PAD.left + slot * active}
                y={PAD.top}
                width={slot}
                height={plotHeight}
                rx={4}
                className="fill-accent-tint"
              />
            )}
            {ticks.map((tick) => (
              <g key={tick}>
                <line
                  x1={PAD.left}
                  x2={width - PAD.right}
                  y1={y(tick)}
                  y2={y(tick)}
                  className={tick === 0 ? 'stroke-border-strong' : 'stroke-border'}
                />
                <text
                  x={PAD.left - 8}
                  y={y(tick) + 4}
                  textAnchor="end"
                  className="fill-text-muted text-[0.68rem] tabular-nums"
                >
                  {measure === 'revenue'
                    ? formatCompactMoney(tick, currency)
                    : formatCount(tick)}
                </text>
              </g>
            ))}
            {trend.map((point, index) =>
              values[index] > 0 ? (
                <path
                  key={point.period_start}
                  d={columnPath(
                    x(index) - columnWidth / 2,
                    // A small sale still shows as a sliver, never as nothing.
                    Math.min(y(values[index]), base - 2),
                    columnWidth,
                    base,
                  )}
                  className={`transition-opacity ${
                    index === bestIndex ? 'fill-accent-hover' : 'fill-accent'
                  }`}
                  opacity={
                    active !== null && active !== index ? 0.45 : isToday(point) ? 0.55 : 1
                  }
                />
              ) : null,
            )}
            {bestIndex >= 0 && active === null && (
              <text
                x={Math.min(
                  width - PAD.right - BEST_LABEL_HALF,
                  Math.max(PAD.left + BEST_LABEL_HALF, x(bestIndex)),
                )}
                y={y(highest) - 7}
                textAnchor="middle"
                className="fill-text text-[0.7rem] font-bold tabular-nums"
              >
                {figure(highest)}
              </text>
            )}
            {trend.map((point, index) =>
              // Every nth date, and the last one in place of a neighbour it would run into.
              (index % every === 0 && trend.length - 1 - index >= every) ||
              index === trend.length - 1 ? (
                <text
                  key={point.period_start}
                  x={
                    index === trend.length - 1 && slot < TICK_ROOM
                      ? width - PAD.right
                      : x(index)
                  }
                  y={height - 8}
                  textAnchor={
                    index === trend.length - 1 && slot < TICK_ROOM ? 'end' : 'middle'
                  }
                  className="fill-text-muted text-[0.68rem]"
                >
                  {formatTick(point.period_start, groupBy)}
                </text>
              ) : null,
            )}
          </svg>
        )}

        {shown && active !== null && (
          <div
            role="status"
            className="border-border bg-bg pointer-events-none absolute top-1 z-10 w-44 rounded-lg border px-3 py-2 shadow-lg"
            style={{
              // Beside the column, on whichever side has room.
              left:
                x(active) + slot / 2 + 184 > width
                  ? Math.max(0, x(active) - slot / 2 - 184)
                  : x(active) + slot / 2 + 8,
            }}
          >
            <p className="text-text m-0 mb-1 text-[0.76rem] font-bold">
              {formatPointName(shown.period_start, groupBy)}
              {isToday(shown) && (
                <span className="text-text-muted font-normal"> · today so far</span>
              )}
            </p>
            {(
              [
                ['Revenue', money(shown.revenue), 'revenue'],
                ['Orders', formatCount(shown.orders), 'orders'],
                ['Units', formatCount(shown.units_sold), 'units_sold'],
              ] as const
            ).map(([name, value, key]) => (
              <p
                key={key}
                className="text-text-muted m-0 flex items-center gap-1.5 text-[0.74rem]"
              >
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    key === measure ? 'bg-accent' : 'bg-border-strong'
                  }`}
                />
                {name}
                <strong className="text-text ml-auto font-bold tabular-nums">
                  {value}
                </strong>
              </p>
            ))}
          </div>
        )}
      </div>

      {bestIndex >= 0 && (
        <ul className="text-text-muted m-0 flex list-none flex-wrap items-center gap-x-4 gap-y-1 p-0 pt-1 text-[0.72rem]">
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="bg-accent h-2.5 w-2.5 rounded-sm" />
            {series}
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden="true" className="bg-accent-hover h-2.5 w-2.5 rounded-sm" />
            Best {per}
          </li>
          {trend.some(isToday) && (
            <li className="flex items-center gap-1.5">
              <span
                aria-hidden="true"
                className="bg-accent h-2.5 w-2.5 rounded-sm opacity-55"
              />
              Today so far
            </li>
          )}
        </ul>
      )}

      <div className="sr-only">
        <table>
          <caption>Sales over time</caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              <th scope="col">Revenue</th>
              <th scope="col">Orders</th>
              <th scope="col">Units sold</th>
            </tr>
          </thead>
          <tbody>
            {trend.map((point) => (
              <tr key={point.period_start}>
                <th scope="row">{formatPointName(point.period_start, groupBy)}</th>
                <td>{money(point.revenue)}</td>
                <td>{formatCount(point.orders)}</td>
                <td>{formatCount(point.units_sold)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
