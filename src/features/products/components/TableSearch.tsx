import { SearchIcon } from '../../../components/ui/icons.tsx'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'

/** The small search box in a table card's header. Escape empties it. */
export function TableSearch({
  label,
  value,
  onChange,
}: {
  /** What is searched, e.g. "Search variants" — also the placeholder. */
  label: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <label className="relative block w-full sm:w-56">
      <span className="sr-only">{label}</span>
      <SearchIcon
        width={15}
        height={15}
        className="text-text-muted pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2"
      />
      <input
        type="search"
        value={value}
        maxLength={MAX_TEXT}
        placeholder={label}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') onChange('')
        }}
        className="border-border-strong bg-bg text-text focus:border-accent w-full rounded-lg border py-1.5 pr-2 pl-8 text-[0.82rem] outline-none"
      />
    </label>
  )
}
