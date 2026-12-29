import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  CalendarIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
} from '../../../components/ui/icons.tsx'
import {
  addDays,
  matchingPreset,
  monthGrid,
  parseYmd,
  toYmd,
  type RangePreset,
} from '../../../components/ui/dateRange.ts'
import { storeToday } from '../../../lib/storeTime.ts'

const CUSTOM = 'Custom Range'
const EDGE = 12
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']

const span = (from: Date, to: Date) => ({ from: toYmd(from), to: toYmd(to) })

/** The choices of the Called date filter, in the order they are listed ("Custom Range" is added). */
const CALLED_DATE_PRESETS: RangePreset[] = [
  { label: 'All Time', range: () => ({ from: '', to: '' }) },
  { label: 'Today', range: (today) => span(today, today) },
  { label: 'Yesterday', range: (today) => span(addDays(today, -1), addDays(today, -1)) },
  { label: 'Last 7 Days', range: (today) => span(addDays(today, -6), today) },
  { label: 'Last 30 Days', range: (today) => span(addDays(today, -29), today) },
  {
    label: 'This Month',
    range: (today) => span(new Date(today.getFullYear(), today.getMonth(), 1), today),
  },
  {
    label: 'Last Month',
    range: (today) =>
      span(
        new Date(today.getFullYear(), today.getMonth() - 1, 1),
        new Date(today.getFullYear(), today.getMonth(), 0),
      ),
  },
]

const shortDay = (value: string) => {
  const date = parseYmd(value)
  return date
    ? date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : ''
}

/** The words on the button for a range that is not one of the quick choices. */
function rangeText(from: string, to: string): string {
  if (from && to) return `${shortDay(from)} – ${shortDay(to)}`
  if (from) return `From ${shortDay(from)}`
  return `Until ${shortDay(to)}`
}

interface CalledDateFilterProps {
  from: string
  to: string
  onChange: (range: { from: string; to: string }) => void
}

/**
 * The Called date filter of a cron job's calls. The button shows `Called date: <range>`; pressing it
 * opens a panel that **floats under the button** (portalled, fixed to the screen — it never moves the
 * page and no parent can clip it): the quick choices, and — for Custom Range — From / To boxes with a
 * compact calendar and Apply / Cancel. A quick choice applies at once; a custom range only on Apply,
 * and only when the first day is not after the last. Closes on an outside click, Escape or a choice.
 */
export function CalledDateFilter({ from, to, onChange }: CalledDateFilterProps) {
  const today = storeToday()
  const preset = matchingPreset({ from, to }, today, CALLED_DATE_PRESETS)
  const hasRange = Boolean(from || to)
  const current = preset?.label ?? (hasRange ? rangeText(from, to) : 'All Time')

  const [open, setOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const [draft, setDraft] = useState({ from, to })
  const [view, setView] = useState({ year: today.getFullYear(), month: today.getMonth() })
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  function openPanel() {
    const custom = hasRange && !preset
    setDraft({ from, to })
    setCustomOpen(custom)
    const day = parseYmd(from || to)
    setView({
      year: (day ?? today).getFullYear(),
      month: (day ?? today).getMonth(),
    })
    setOpen(true)
  }

  function close(focusButton = true) {
    setOpen(false)
    setPlace(null)
    if (focusButton) trigger.current?.focus()
  }

  // Under the button, left edges aligned; moved in from the window's edge or above it when needed.
  useLayoutEffect(() => {
    if (!open || !trigger.current || !panel.current) return
    const button = trigger.current.getBoundingClientRect()
    const box = panel.current.getBoundingClientRect()
    let left = Math.min(button.left, window.innerWidth - box.width - EDGE)
    left = Math.max(EDGE, left)
    let top = button.bottom + 6
    if (
      top + box.height > window.innerHeight - EDGE &&
      button.top - 6 - box.height > EDGE
    ) {
      top = button.top - 6 - box.height
    }
    setPlace({ top, left })
  }, [open, customOpen])

  useEffect(() => {
    if (!open) return undefined
    const away = (event: PointerEvent) => {
      const target = event.target as Node
      if (!panel.current?.contains(target) && !trigger.current?.contains(target)) {
        close(false)
      }
    }
    const key = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        close()
      }
    }
    const leave = () => close(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('keydown', key, true)
    window.addEventListener('resize', leave)
    window.addEventListener('scroll', leave, true)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('keydown', key, true)
      window.removeEventListener('resize', leave)
      window.removeEventListener('scroll', leave, true)
    }
    // `close` only touches state set in this component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const wrongOrder = Boolean(draft.from && draft.to && draft.from > draft.to)
  const canApply = Boolean(draft.from || draft.to) && !wrongOrder

  function choose(name: string) {
    if (name === CUSTOM) {
      setCustomOpen(true)
      return
    }
    const quick = CALLED_DATE_PRESETS.find((item) => item.label === name)
    if (!quick) return
    onChange(quick.range(today))
    close()
  }

  function pick(day: Date) {
    const ymd = toYmd(day)
    setDraft((now) => {
      if (!now.from || now.to) return { from: ymd, to: '' }
      return ymd < now.from ? { from: ymd, to: '' } : { from: now.from, to: ymd }
    })
  }

  function apply() {
    if (!canApply) return
    onChange(draft)
    close()
  }

  function step(delta: number) {
    setView(({ year, month }) => {
      const next = new Date(year, month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  const choices = [...CALLED_DATE_PRESETS.map((item) => item.label), CUSTOM]
  const selectedName = customOpen
    ? CUSTOM
    : (preset?.label ?? (hasRange ? CUSTOM : 'All Time'))
  const low = draft.from || draft.to
  const high = draft.to || draft.from
  const monthName = new Date(view.year, view.month, 1).toLocaleDateString('en-GB', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Called date: ${current}`}
        onClick={() => (open ? close(false) : openPanel())}
        className={`border-border bg-bg text-text hover:border-accent flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-[0.76rem] transition-colors ${
          open ? 'border-accent outline-accent-tint outline-2' : ''
        }`}
      >
        <CalendarIcon width={14} height={14} className="text-text-muted shrink-0" />
        <span className="font-semibold whitespace-nowrap">Called date:</span>
        <span className="max-w-48 truncate font-bold">{current}</span>
        <ChevronDownIcon
          width={14}
          height={14}
          className={`text-text-muted shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open &&
        createPortal(
          <div
            ref={panel}
            role="dialog"
            aria-label="Called date"
            style={{ top: place?.top ?? 0, left: place?.left ?? 0 }}
            className={`border-border bg-bg fixed z-50 flex rounded-xl border shadow-lg ${
              place ? '' : 'invisible'
            }`}
          >
            <div
              role="listbox"
              aria-label="Called date quick choices"
              className="flex w-44 flex-col gap-0.5 p-1.5"
            >
              {choices.map((name) => {
                const selected = name === selectedName
                return (
                  <button
                    key={name}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    onClick={() => choose(name)}
                    className={`hover:bg-accent-tint flex h-8 cursor-pointer items-center justify-between gap-3 rounded-lg border-none px-2.5 text-left text-[0.78rem] font-semibold ${
                      selected ? 'bg-accent-tint text-text' : 'text-text bg-transparent'
                    }`}
                  >
                    {name}
                    {selected && (
                      <CheckIcon width={13} height={13} className="text-accent" />
                    )}
                  </button>
                )
              })}
            </div>

            {customOpen && (
              <div className="border-border flex w-64 flex-col gap-2 border-l p-3">
                <div className="grid grid-cols-2 gap-2">
                  {(['from', 'to'] as const).map((side) => (
                    <label
                      key={side}
                      className="text-text-muted flex flex-col gap-1 text-[0.68rem] font-semibold"
                    >
                      {side === 'from' ? 'From date' : 'To date'}
                      <input
                        type="date"
                        aria-label={side === 'from' ? 'From date' : 'To date'}
                        value={draft[side]}
                        max={side === 'from' ? draft.to || undefined : undefined}
                        min={side === 'to' ? draft.from || undefined : undefined}
                        onChange={(event) =>
                          setDraft((now) => ({ ...now, [side]: event.target.value }))
                        }
                        className={`bg-bg text-text h-8 min-w-0 rounded-lg border px-1.5 text-[0.72rem] font-medium outline-none ${
                          wrongOrder
                            ? 'border-danger'
                            : 'border-border focus:border-accent'
                        }`}
                      />
                    </label>
                  ))}
                </div>
                {wrongOrder && (
                  <p role="alert" className="text-danger m-0 text-[0.7rem]">
                    The first day can&apos;t be after the last day.
                  </p>
                )}

                <div className="flex items-center justify-between">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() => step(-1)}
                    className="text-text-muted hover:bg-accent-tint flex size-6 cursor-pointer items-center justify-center rounded-md border-none bg-transparent"
                  >
                    <ChevronRightIcon width={13} height={13} className="rotate-180" />
                  </button>
                  <span className="text-[0.78rem] font-bold">{monthName}</span>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() => step(1)}
                    className="text-text-muted hover:bg-accent-tint flex size-6 cursor-pointer items-center justify-center rounded-md border-none bg-transparent"
                  >
                    <ChevronRightIcon width={13} height={13} />
                  </button>
                </div>
                <div className="grid grid-cols-7 gap-y-0.5 text-center text-[0.7rem]">
                  {WEEKDAYS.map((day) => (
                    <span key={day} className="text-text-muted font-semibold">
                      {day}
                    </span>
                  ))}
                  {monthGrid(view.year, view.month).map((day) => {
                    const ymd = toYmd(day)
                    const inMonth = day.getMonth() === view.month
                    const edge = ymd === draft.from || ymd === draft.to
                    const inside = Boolean(low && high && ymd >= low && ymd <= high)
                    return (
                      <button
                        key={ymd}
                        type="button"
                        aria-label={day.toLocaleDateString('en-GB', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                        aria-pressed={edge}
                        onClick={() => pick(day)}
                        className={`h-7 cursor-pointer border-none text-[0.72rem] ${
                          edge
                            ? 'bg-accent rounded-md font-bold text-white'
                            : inside
                              ? 'bg-accent-tint text-text'
                              : 'text-text hover:bg-accent-tint/60 bg-transparent'
                        } ${inMonth ? '' : 'opacity-40'} ${
                          ymd === toYmd(today) && !edge
                            ? 'ring-accent rounded-md ring-1'
                            : ''
                        }`}
                      >
                        {day.getDate()}
                      </button>
                    )
                  })}
                </div>

                <div className="flex justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => close()}
                    className="border-border bg-bg text-text hover:border-accent h-8 cursor-pointer rounded-lg border px-3 text-[0.76rem] font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!canApply}
                    onClick={apply}
                    className="bg-accent h-8 cursor-pointer rounded-lg border-none px-3 text-[0.76rem] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Apply
                  </button>
                </div>
              </div>
            )}
          </div>,
          document.body,
        )}
    </>
  )
}
