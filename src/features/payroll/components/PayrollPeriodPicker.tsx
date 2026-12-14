import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  CalendarIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from '../../../components/ui/icons.tsx'
import type { PayrollPeriodKind } from '../../../lib/api/payroll.ts'

const PANEL_WIDTH = 288
const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleString('en-GB', { month: 'short' }),
)
const WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']

const WEEK_NAV =
  'border-border bg-bg text-text hover:border-accent inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border transition-colors disabled:pointer-events-none disabled:opacity-50'

const pad = (n: number) => String(n).padStart(2, '0')
const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const parseDay = (text: string): Date | null => {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(text)
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null
}
/** Monday of the week that holds `d` (local time, so no time-zone shift). */
const mondayOf = (d: Date) => {
  const back = (d.getDay() + 6) % 7
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back)
}
const addDays = (d: Date, n: number) =>
  new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const rangeText = (from: Date, to: Date) => {
  const f = (d: Date, year: boolean) =>
    d.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      ...(year ? { year: 'numeric' } : {}),
    })
  return `${f(from, false)} – ${f(to, true)}`
}

interface PayrollPeriodPickerProps {
  kind: PayrollPeriodKind
  /** The backend's label for the period on screen ("December 2026"). */
  label: string
  /** First day of the period on screen (YYYY-MM-DD), '' until it loads. */
  dateFrom: string
  /** Last day of the period on screen (YYYY-MM-DD), '' until it loads. */
  dateTo: string
  /** Called with the API's own words: `month` + `YYYY-MM`, or `week` + `YYYY-MM-DD` ('' = now). */
  onApply: (choice: { period: PayrollPeriodKind; anchor: string }) => void
}

/**
 * The Payroll period selector: a button that opens one compact dropdown with Month / Week tabs,
 * a year + 3 × 4 month grid or a week calendar. There is no Apply button: a month, or the day a
 * week should start on, is used the moment it is clicked; in Week mode ‹ › beside the button move
 * seven days. The week highlighted is always the one the backend answered with.
 */
export function PayrollPeriodPicker({
  kind,
  label,
  dateFrom,
  dateTo,
  onApply,
}: PayrollPeriodPickerProps) {
  const [open, setOpen] = useState(false)
  const [mode, setMode] = useState<PayrollPeriodKind>(kind)
  const [year, setYear] = useState(() => new Date().getFullYear())
  const [chosenMonth, setChosenMonth] = useState<string | null>(null) // YYYY-MM
  const [view, setView] = useState(() => new Date()) // month shown by the week calendar
  const [pos, setPos] = useState({ top: 0, left: 0 })
  const button = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const id = useId()

  const openPanel = () => {
    const start = parseDay(dateFrom) ?? new Date()
    setMode(kind)
    setYear(start.getFullYear())
    setChosenMonth(iso(start).slice(0, 7))
    setView(new Date(start.getFullYear(), start.getMonth(), 1))
    const r = button.current?.getBoundingClientRect()
    if (r) {
      setPos({
        top: r.bottom + 6,
        left: Math.max(8, Math.min(r.left, window.innerWidth - PANEL_WIDTH - 8)),
      })
    }
    setOpen(true)
  }

  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false)
        button.current?.focus()
      }
    }
    const onDown = (e: MouseEvent) => {
      const t = e.target as Node
      if (!panel.current?.contains(t) && !button.current?.contains(t)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    window.addEventListener('resize', close)
    window.addEventListener('scroll', close, true)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
      window.removeEventListener('resize', close)
      window.removeEventListener('scroll', close, true)
    }
  }, [open])

  const choose = (period: PayrollPeriodKind, anchor: string) => {
    onApply({ period, anchor })
    setOpen(false)
    button.current?.focus()
  }

  const first = new Date(view.getFullYear(), view.getMonth(), 1)
  const gridStart = mondayOf(first)
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i))
  const weekStart = kind === 'week' ? parseDay(dateFrom) : null
  const weekEnd = weekStart ? (parseDay(dateTo) ?? addDays(weekStart, 6)) : null

  const moveWeek = (days: number) => {
    if (weekStart) onApply({ period: 'week', anchor: iso(addDays(weekStart, days)) })
    setOpen(false)
  }
  /** The Week tab shows the current week at once; a day clicked after it starts another. */
  const showTab = (next: PayrollPeriodKind) => {
    setMode(next)
    if (next === 'week' && kind !== 'week') {
      onApply({ period: 'week', anchor: '' })
      setView(new Date(new Date().getFullYear(), new Date().getMonth(), 1))
    }
  }

  const NAV =
    'border-border text-text hover:border-accent inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border bg-transparent'

  return (
    <>
      <div className="inline-flex items-center gap-1.5">
        {kind === 'week' && (
          <button
            type="button"
            aria-label="Previous week"
            title="Previous week"
            disabled={!weekStart}
            onClick={() => moveWeek(-7)}
            className={WEEK_NAV}
          >
            <ChevronRightIcon width={14} height={14} className="rotate-180" />
          </button>
        )}
        <button
          ref={button}
          type="button"
          aria-haspopup="dialog"
          aria-expanded={open}
          aria-controls={id}
          aria-label="Payroll period"
          onClick={() => (open ? setOpen(false) : openPanel())}
          className="border-border bg-bg text-text hover:border-accent inline-flex h-9 min-w-48 cursor-pointer items-center justify-between gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors"
        >
          <span className="inline-flex items-center gap-2">
            <CalendarIcon width={16} height={16} />
            {label || '—'}
          </span>
          <ChevronDownIcon
            width={14}
            height={14}
            className={`transition-transform ${open ? 'rotate-180' : ''}`}
          />
        </button>
        {kind === 'week' && (
          <button
            type="button"
            aria-label="Next week"
            title="Next week"
            disabled={!weekStart}
            onClick={() => moveWeek(7)}
            className={WEEK_NAV}
          >
            <ChevronRightIcon width={14} height={14} />
          </button>
        )}
      </div>
      {open &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="dialog"
            aria-label="Choose pay period"
            style={{ top: pos.top, left: pos.left, width: PANEL_WIDTH }}
            className="border-border-strong bg-bg fixed z-50 rounded-xl border p-3 shadow-lg"
          >
            <div
              role="tablist"
              className="border-border bg-surface mb-3 grid grid-cols-2 gap-1 rounded-lg border p-[3px]"
            >
              {(['month', 'week'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={mode === k}
                  onClick={() => showTab(k)}
                  className={`h-8 cursor-pointer rounded-md border-none text-[0.82rem] font-semibold capitalize transition-colors ${
                    mode === k
                      ? 'bg-accent text-accent-contrast'
                      : 'text-text hover:bg-accent-tint bg-transparent'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>

            {mode === 'month' ? (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous year"
                    onClick={() => setYear(year - 1)}
                    className={NAV}
                  >
                    <ChevronRightIcon width={14} height={14} className="rotate-180" />
                  </button>
                  <span className="text-[0.9rem] font-bold tabular-nums">{year}</span>
                  <button
                    type="button"
                    aria-label="Next year"
                    onClick={() => setYear(year + 1)}
                    className={NAV}
                  >
                    <ChevronRightIcon width={14} height={14} />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {MONTHS.map((name, i) => {
                    const chosen = chosenMonth === `${year}-${pad(i + 1)}`
                    return (
                      <button
                        key={name}
                        type="button"
                        aria-pressed={chosen}
                        onClick={() => choose('month', `${year}-${pad(i + 1)}`)}
                        className={`h-9 cursor-pointer rounded-md border text-[0.82rem] font-semibold transition-colors ${
                          chosen
                            ? 'border-accent bg-accent text-accent-contrast'
                            : 'border-border text-text hover:bg-accent-tint bg-transparent'
                        }`}
                      >
                        {name}
                      </button>
                    )
                  })}
                </div>
              </div>
            ) : (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))
                    }
                    className={NAV}
                  >
                    <ChevronRightIcon width={14} height={14} className="rotate-180" />
                  </button>
                  <span className="text-[0.88rem] font-bold">
                    {view.toLocaleString('en-GB', { month: 'long', year: 'numeric' })}
                  </span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))
                    }
                    className={NAV}
                  >
                    <ChevronRightIcon width={14} height={14} />
                  </button>
                </div>
                <div className="text-text-muted mb-1 grid grid-cols-7 text-center text-[0.68rem] font-semibold">
                  {WEEKDAYS.map((w) => (
                    <span key={w}>{w}</span>
                  ))}
                </div>
                <div className="grid grid-cols-7">
                  {days.map((d) => {
                    const inWeek = weekStart && weekEnd && d >= weekStart && d <= weekEnd
                    const edge =
                      weekStart &&
                      weekEnd &&
                      (iso(d) === iso(weekStart) || iso(d) === iso(weekEnd))
                    const outside = d.getMonth() !== view.getMonth()
                    return (
                      <button
                        key={iso(d)}
                        type="button"
                        aria-label={d.toLocaleDateString('en-GB', {
                          weekday: 'long',
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                        aria-pressed={Boolean(inWeek)}
                        onClick={() => choose('week', iso(d))}
                        className={`h-8 cursor-pointer border-none text-[0.78rem] tabular-nums transition-colors ${
                          edge
                            ? 'bg-accent text-accent-contrast font-bold'
                            : inWeek
                              ? 'bg-accent-tint text-text font-semibold'
                              : outside
                                ? 'text-text-muted hover:bg-accent-tint/60 bg-transparent opacity-60'
                                : 'text-text hover:bg-accent-tint/60 bg-transparent'
                        } ${iso(d) === iso(weekStart ?? new Date(0)) ? 'rounded-l-md' : ''} ${
                          iso(d) === iso(weekEnd ?? new Date(0)) ? 'rounded-r-md' : ''
                        }`}
                      >
                        {d.getDate()}
                      </button>
                    )
                  })}
                </div>
                <p
                  className="text-text-muted mt-2 text-center text-[0.76rem]"
                  aria-live="polite"
                >
                  {weekStart ? (
                    <>
                      Week:{' '}
                      <b className="text-text">
                        {rangeText(weekStart, weekEnd ?? weekStart)}
                      </b>
                    </>
                  ) : (
                    'Pick the first day of the week'
                  )}
                </p>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}
