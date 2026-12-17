import { useState } from 'react'
import { ChevronDownIcon } from '../../../components/ui/icons.tsx'
import { SELECT_THEME } from '../../../components/ui/SelectField.tsx'

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1))
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, '0'))
// Labelled boxes: the name sits inside, above the value, with our own chevron.
const BOX = `border-accent/70 bg-surface text-text focus:border-accent h-14 w-full cursor-pointer appearance-none rounded-lg border px-3 pt-5 pb-1 text-[1rem] font-semibold outline-none disabled:cursor-default disabled:opacity-60 ${SELECT_THEME}`

interface TimeParts {
  hour: string
  minute: string
  period: string
}

/** "17:05" → 5, 05, PM. Anything else is three empty boxes. */
function toParts(value: string): TimeParts {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  if (!match) return { hour: '', minute: '', period: '' }
  const hours = Number(match[1])
  return {
    hour: String(hours % 12 || 12),
    minute: match[2] ?? '',
    period: hours < 12 ? 'AM' : 'PM',
  }
}

/** 5, 05, PM → "17:05"; "" until both the hour and AM / PM are chosen. */
function toValue({ hour, minute, period }: TimeParts): string {
  if (!hour || !period) return ''
  const hours = (Number(hour) % 12) + (period === 'PM' ? 12 : 0)
  return `${String(hours).padStart(2, '0')}:${minute || '00'}`
}

interface TimeFieldProps {
  label: string
  /** 24-hour "HH:MM", as the API takes it, or "". */
  value: string
  disabled?: boolean
  onChange: (value: string) => void
}

/**
 * A time picked on the 12-hour clock: hour, minute and AM / PM. A native time input follows the
 * computer's own clock setting, which can be 24-hour, so it is not used.
 */
export function TimeField({ label, value, disabled, onChange }: TimeFieldProps) {
  const [parts, setParts] = useState(() => toParts(value))

  function change(next: Partial<TimeParts>) {
    const merged = { ...parts, ...next }
    if (merged.hour && !merged.minute) merged.minute = '00'
    setParts(merged)
    onChange(toValue(merged))
  }

  const box = (
    part: keyof TimeParts,
    name: string,
    empty: string,
    choices: readonly string[],
  ) => {
    const select = (
      <select
        aria-label={`${label} ${name}`}
        value={parts[part]}
        disabled={disabled}
        onChange={(event) => change({ [part]: event.target.value })}
        className={BOX}
      >
        <option value="" disabled>
          --
        </option>
        {choices.map((choice) => (
          <option key={choice} value={choice}>
            {part === 'hour' ? choice.padStart(2, '0') : choice}
          </option>
        ))}
      </select>
    )
    return (
      <div className="relative min-w-0 flex-1">
        {select}
        <span
          aria-hidden="true"
          className="text-text-muted pointer-events-none absolute top-1.5 left-3 text-[0.72rem] font-medium"
        >
          {empty}
        </span>
        <ChevronDownIcon
          width={16}
          height={16}
          className="text-text pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2"
        />
      </div>
    )
  }

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-1 border-none p-0">
      <legend className="text-text mb-1 p-0 text-[0.85rem] font-semibold">{label}</legend>
      <div className="flex gap-3">
        {box('hour', 'hour', 'Hour', HOURS)}
        {box('minute', 'minute', 'Min', MINUTES)}
        {box('period', 'AM or PM', 'AM/PM', ['AM', 'PM'])}
      </div>
    </fieldset>
  )
}
