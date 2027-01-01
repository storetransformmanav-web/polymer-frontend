import { useEffect, useRef, useState } from 'react'
import { XIcon } from '../../../components/ui/icons.tsx'
import type { MatchingItem } from '../../../lib/api/matchingItems.ts'
import { useMatchingVariants } from '../hooks/useProductOperations.ts'

const INPUT =
  'border-border-strong bg-surface text-text focus:border-accent h-7 w-full border px-2 text-[0.78rem] outline-none'

/**
 * The picker of "Does product have a matching item?": the chosen products as removable chips ("No" when
 * none), a search box and the variants `GET /product-details/variants?search=` finds, each added with a
 * click. It holds the ids (what is saved) and remembers each one's name for the chips and the question.
 */
export function MatchingItemsPicker({
  label,
  ids,
  names,
  selfId,
  onChange,
}: {
  label: string
  ids: string[]
  /** Names known for ids (the chosen ones, as they were read or picked). */
  names: Record<string, string>
  /** This variant's own id: it can't be its own matching item. */
  selfId: string
  onChange: (ids: string[], names: Record<string, string>) => void
}) {
  const [search, setSearch] = useState('')
  const [asked, setAsked] = useState('')
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  // The suggestions close on a click outside, or Escape.
  useEffect(() => {
    if (!open) return
    const outside = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [open])

  // A short pause after typing before the list is asked for.
  useEffect(() => {
    const timer = window.setTimeout(() => setAsked(search), 300)
    return () => window.clearTimeout(timer)
  }, [search])

  const found = useMatchingVariants(asked, open)
  const choices: MatchingItem[] = found.options.filter(
    (option) => option.id !== selfId && !ids.includes(option.id),
  )

  function add(option: MatchingItem) {
    onChange([...ids, option.id], { ...names, [option.id]: option.label })
    setSearch('')
    setOpen(false)
  }

  return (
    <div ref={box} className="flex flex-col gap-1.5">
      {ids.length === 0 ? (
        <span className="text-text text-[0.84rem] font-semibold">No</span>
      ) : (
        <ul
          aria-label={`${label}: chosen products`}
          className="m-0 flex list-none flex-wrap gap-1.5 p-0"
        >
          {ids.map((id) => (
            <li
              key={id}
              className="border-border-strong bg-accent-tint flex max-w-full items-center gap-1 border px-1.5 py-0.5 text-[0.76rem]"
            >
              <span className="truncate">{names[id] ?? id}</span>
              <button
                type="button"
                aria-label={`Remove ${names[id] ?? id}`}
                onClick={() =>
                  onChange(
                    ids.filter((other) => other !== id),
                    names,
                  )
                }
                className="hover:text-danger cursor-pointer border-none bg-transparent p-0"
              >
                <XIcon width={12} height={12} />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        aria-label={`Search products for ${label}`}
        placeholder="Type to search, or pick a suggestion"
        autoComplete="off"
        maxLength={100}
        value={search}
        role="combobox"
        aria-expanded={open}
        aria-autocomplete="list"
        onFocus={() => setOpen(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation()
            setOpen(false)
          }
        }}
        onChange={(event) => {
          setSearch(event.target.value)
          setOpen(true)
        }}
        className={INPUT}
      />
      {open && (
        <div className="border-border bg-bg max-h-44 overflow-auto border">
          {found.error ? (
            <p role="alert" className="text-danger m-0 px-2 py-1.5 text-[0.74rem]">
              {found.error}
            </p>
          ) : choices.length === 0 ? (
            <p className="text-text-muted m-0 px-2 py-1.5 text-[0.74rem]">
              {found.isLoading
                ? 'Searching…'
                : asked.trim() === ''
                  ? 'Type a name or SKU to search.'
                  : 'No products found.'}
            </p>
          ) : (
            <ul className="m-0 list-none p-0">
              {choices.map((option) => (
                <li key={option.id}>
                  <button
                    type="button"
                    onClick={() => add(option)}
                    className="hover:bg-accent-tint/60 block w-full cursor-pointer border-none bg-transparent px-2 py-1 text-left text-[0.76rem]"
                  >
                    {option.label}
                    {option.sku && (
                      <span className="text-text-muted ml-1.5 text-[0.68rem]">
                        {option.sku}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
