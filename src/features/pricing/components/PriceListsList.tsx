import { Badge } from '../../../components/ui/Badge.tsx'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import { AlertTriangleIcon, EyeIcon, SearchIcon } from '../../../components/ui/icons.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_ICON,
  ROW_ACTIONS,
} from '../../../components/ui/rowActions.ts'
import type { PriceList } from '../../../lib/api/pricing.ts'
import { dateTime } from '../utils/format.ts'

const TH =
  'text-text border-border-strong bg-table-head sticky top-0 z-[1] border-b px-3 py-3 align-middle text-[0.7rem] font-bold leading-tight tracking-wide uppercase backdrop-blur'
const TD = 'px-3 py-3 align-middle text-[0.85rem]'

interface Props {
  items: PriceList[]
  isPending: boolean
  error: string | null
  hasFilters: boolean
  isStale: boolean
  onOpen: (list: PriceList) => void
  onRetry: () => void
  onClearFilters: () => void
}

const num = (n: number) => n.toLocaleString('en-GB')

/** The lists in a table in its own scrolling box (cards are not drawn: the page is a desktop tool). */
export function PriceListsList({
  items,
  isPending,
  error,
  hasFilters,
  isStale,
  onOpen,
  onRetry,
  onClearFilters,
}: Props) {
  if (error) {
    return (
      <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <p className="text-text m-0 text-[0.9rem]">{error}</p>
        <button
          type="button"
          onClick={onRetry}
          className="border-border bg-bg text-text hover:border-accent h-9 cursor-pointer rounded-lg border px-4 text-[0.82rem] font-semibold"
        >
          Try again
        </button>
      </div>
    )
  }
  if (!isPending && items.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 p-10 text-center">
        <SearchIcon width={28} height={28} className="text-text-muted" />
        <p className="text-text m-0 text-[0.9rem]">
          {hasFilters ? 'No price lists match your search.' : 'No price lists yet.'}
        </p>
        {hasFilters && (
          <button
            type="button"
            onClick={onClearFilters}
            className="border-border bg-bg text-text hover:border-accent h-9 cursor-pointer rounded-lg border px-4 text-[0.82rem] font-semibold"
          >
            Clear all
          </button>
        )}
      </div>
    )
  }
  return (
    <div
      className={`relative overflow-auto lg:min-h-0 lg:flex-1 ${isStale ? 'opacity-70' : ''}`}
    >
      <table className="w-full min-w-[56rem] border-collapse">
        <thead>
          <tr>
            <th className={`${TH} text-left`}>Code</th>
            <th className={`${TH} text-left`}>Name</th>
            <th className={`${TH} text-center`}>Source</th>
            <th className={`${TH} text-center`}>Products</th>
            <th className={`${TH} text-center`}>£0 prices</th>
            <th className={`${TH} text-center`}>Customers</th>
            <th className={`${TH} text-center`}>Status</th>
            <th className={`${TH} text-left`}>Updated</th>
            <th className={`${TH} text-center`}>Actions</th>
          </tr>
        </thead>
        <tbody>
          {isPending
            ? Array.from({ length: 8 }, (_, i) => (
                <tr key={i} className="border-border border-b">
                  <td colSpan={9} className="px-3 py-3">
                    <div className="bg-surface h-5 animate-pulse rounded" />
                  </td>
                </tr>
              ))
            : items.map((list) => (
                <tr
                  key={`${list.kind}:${list.code}`}
                  className="border-border hover:bg-accent-tint/60 border-b transition-colors"
                >
                  <td className={`${TD} font-semibold`}>
                    <button
                      type="button"
                      onClick={() => onOpen(list)}
                      className="text-accent cursor-pointer border-0 bg-transparent p-0 text-left font-semibold hover:underline"
                    >
                      <Highlight text={list.code} />
                    </button>
                  </td>
                  <td className={TD}>
                    <Highlight text={list.name} />
                  </td>
                  <td className={`${TD} text-center`}>{list.source || '—'}</td>
                  <td className={`${TD} text-center tabular-nums`}>
                    {num(list.products)}
                  </td>
                  <td className={`${TD} text-center tabular-nums`}>
                    {num(list.zeroPrices)}
                  </td>
                  <td className={`${TD} text-center tabular-nums`}>
                    {num(list.customers)}
                  </td>
                  <td className={`${TD} text-center`}>
                    <Badge
                      tone={list.isActive ? 'success' : 'neutral'}
                      className="w-20 justify-center"
                    >
                      {list.isActive ? 'On' : 'Off'}
                    </Badge>
                  </td>
                  <td className={TD}>{dateTime(list.updatedAt)}</td>
                  <td className={`${TD} text-center`}>
                    <div className={ROW_ACTIONS}>
                      <button
                        type="button"
                        aria-label={`View ${list.name}`}
                        onClick={() => onOpen(list)}
                        className={ROW_ACTION}
                      >
                        <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}
