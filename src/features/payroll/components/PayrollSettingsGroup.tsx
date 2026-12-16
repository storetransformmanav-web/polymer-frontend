import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import { fieldLabel, record } from '../utils/payslipDetails.ts'

/** The boxes of one settings group: text as typed, ticks as true / false. */
export type GroupDraft = Record<string, string | boolean>

/** Read-only words the backend may send inside a group. */
const SKIP = new Set(['ready', 'updated_at', 'updated_by'])

/** The group's own editable fields: whatever plain values the backend sends. */
function fields(source: unknown): [string, unknown][] {
  const all = record(source)
  return Object.entries(all).filter(
    ([key, value]) =>
      !SKIP.has(key) &&
      !(key.endsWith('_text') && key.slice(0, -5) in all) &&
      (value === null || ['string', 'number', 'boolean'].includes(typeof value)),
  )
}

export function startSettingsGroup(source: unknown): GroupDraft {
  return Object.fromEntries(
    fields(source).map(([key, value]) => [
      key,
      typeof value === 'boolean' ? value : String(value ?? ''),
    ]),
  )
}

/** The whole group when anything in it changed, else null. An emptied box is sent as null. */
export function buildSettingsGroup(
  source: unknown,
  start: GroupDraft,
  draft: GroupDraft,
): Record<string, unknown> | null {
  if (Object.keys(draft).every((key) => draft[key] === start[key])) return null
  return Object.fromEntries(
    fields(source).map(([key, original]) => {
      const value = draft[key]
      if (typeof value === 'boolean') return [key, value]
      const typed = value.trim()
      if (typed === '') return [key, null]
      const asNumber = typeof original === 'number' && Number.isFinite(Number(typed))
      return [key, asNumber ? Number(typed) : typed]
    }),
  )
}

export function SettingsGroup({
  title,
  source,
  draft,
  start,
  asking,
  disabled,
  onChange,
}: {
  title: string
  source: unknown
  draft: GroupDraft
  start: GroupDraft
  asking: boolean
  disabled: boolean
  onChange: (draft: GroupDraft) => void
}) {
  const list = fields(source)
  if (list.length === 0) return null
  const changed = list.filter(([key]) => draft[key] !== start[key])
  const shown = (value: string | boolean) =>
    typeof value === 'boolean' ? (value ? 'Yes' : 'No') : value || 'Empty'
  if (asking && changed.length === 0) return null
  const id = title.toLowerCase().replace(/\s+/g, '-')
  return (
    <section aria-label={title}>
      <h3 className="m-0 mb-2.5 text-[0.95rem] font-bold">{title}</h3>
      {asking ? (
        <ul className="border-border bg-surface m-0 flex list-none flex-col gap-1.5 border px-4 py-3 text-[0.85rem]">
          {changed.map(([key]) => (
            <li key={key} className="break-words">
              {fieldLabel(key)}: {shown(start[key])} →{' '}
              <strong>{shown(draft[key])}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <div className="border-border bg-surface grid gap-3 border px-4 py-3.5 sm:grid-cols-2">
          {list.map(([key]) =>
            typeof draft[key] === 'boolean' ? (
              <label key={key} className="flex items-center gap-2 text-[0.85rem]">
                <input
                  type="checkbox"
                  checked={draft[key]}
                  disabled={disabled}
                  onChange={(event) =>
                    onChange({ ...draft, [key]: event.target.checked })
                  }
                  className="accent-accent h-4 w-4"
                />
                {fieldLabel(key)}
              </label>
            ) : (
              <div key={key}>
                <label
                  htmlFor={`payroll-${id}-${key}`}
                  className="text-text-muted mb-1 block text-[0.72rem] font-bold tracking-wide uppercase"
                >
                  {fieldLabel(key)}
                </label>
                <input
                  id={`payroll-${id}-${key}`}
                  maxLength={MAX_TEXT}
                  value={String(draft[key] ?? '')}
                  disabled={disabled}
                  onChange={(event) => onChange({ ...draft, [key]: event.target.value })}
                  className="border-border bg-bg text-text focus:border-accent h-9 w-full rounded-lg border px-3 text-[0.85rem] outline-none"
                />
              </div>
            ),
          )}
        </div>
      )}
    </section>
  )
}
