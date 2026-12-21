import type { ReactNode } from 'react'
import type { UserListResponse } from '../../../lib/api/endpoints.ts'
import type { UserType } from '../../../lib/api/endpoints.ts'

/**
 * **Polymer users / Test users** above the users table, each with its count from the list
 * answer's `totals`. Drawn only when the backend sends both counts (null means its database is not
 * set up for user types yet).
 */
export function UserTypeTabs({
  totals,
  selected,
  onSelect,
  extra,
}: {
  totals: UserListResponse['totals']
  selected: UserType
  onSelect: (type: UserType) => void
  /** Shown at the right end of the row (the welcome emails pill). */
  extra?: ReactNode
}) {
  const live = totals?.live_users
  const test = totals?.test_users
  if (live == null || test == null) {
    return extra ? (
      <div className="border-border flex shrink-0 justify-end border-b px-3 py-2">
        {extra}
      </div>
    ) : null
  }

  const tabs: { value: UserType; label: string; count: number }[] = [
    { value: 'live', label: 'Polymer users', count: live },
    { value: 'test', label: 'Test users', count: test },
  ]
  return (
    <div className="border-border flex shrink-0 flex-wrap items-center gap-2 border-b px-3 py-2">
      <div role="tablist" aria-label="User type" className="flex flex-wrap gap-1">
        {tabs.map((tab) => (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={selected === tab.value}
            onClick={() => onSelect(tab.value)}
            className={`cursor-pointer rounded-lg border-none px-3 py-1.5 text-[0.85rem] font-bold transition-colors ${
              selected === tab.value
                ? 'bg-accent-tint text-accent'
                : 'text-text-muted hover:text-text bg-transparent'
            }`}
          >
            {tab.label}{' '}
            <span className="font-semibold tabular-nums">
              ({tab.count.toLocaleString('en-GB')})
            </span>
          </button>
        ))}
      </div>
      {extra && <div className="ml-auto">{extra}</div>}
    </div>
  )
}
