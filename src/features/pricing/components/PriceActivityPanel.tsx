import { useState, type ReactNode } from 'react'
import {
  AlertTriangleIcon,
  ChevronDownIcon,
  InfoIcon,
  PencilIcon,
  PoundIcon,
  SearchIcon,
  UsersIcon,
  type IconProps,
} from '../../../components/ui/icons.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import type { PriceHistoryLine, PriceKind } from '../../../lib/api/pricing.ts'
import { formatDate } from '../../../lib/format.ts'
import { formatStoreClockAmPm } from '../../../lib/storeTime.ts'
import { usePriceHistory } from '../hooks/usePricing.ts'

const SKELETON_ROWS = 6

/** "price_ended" → "Price ended": a word the API sends, written for people. */
function humanize(value: string): string {
  const words = value.replace(/[_-]+/g, ' ').trim().toLowerCase()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : ''
}

/** Any detail value as plain text (never markup). */
function valueText(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—'
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  try {
    return JSON.stringify(value)
  } catch {
    return String(value)
  }
}

/** The icon of a kind of change, by the words its action holds (another action gets the info icon). */
function ChangeIcon({ action, ...props }: { action: string } & IconProps) {
  const word = action.toLowerCase()
  if (word.includes('customer')) return <UsersIcon {...props} />
  if (word.includes('price') || word.includes('recalc')) return <PoundIcon {...props} />
  if (word.includes('rename') || word.includes('note') || word.includes('update'))
    return <PencilIcon {...props} />
  return <InfoIcon {...props} />
}

function Message({ children }: { children: ReactNode }) {
  return (
    <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.82rem]">
      {children}
    </div>
  )
}

/** One recorded change: a dot on the line, the day and time, and a card with the action, its summary, who and when. */
function ActivityRow({ line }: { line: PriceHistoryLine }) {
  const [open, setOpen] = useState(false)
  const title = humanize(line.action) || 'Change'
  const entries = Object.entries(line.details)
  return (
    <li className="group relative flex items-start gap-4 pb-3.5 pl-7 last:pb-0">
      <span
        aria-hidden="true"
        className="bg-bg border-accent absolute top-5 left-0 z-[1] size-3.5 rounded-full border-[3px]"
      />
      <span
        aria-hidden="true"
        className="bg-border-strong absolute top-5 -bottom-3.5 left-[6px] w-px group-last:hidden"
      />
      <div className="w-28 shrink-0 pt-2.5">
        <p className="m-0 text-[0.78rem] leading-tight font-bold">
          {line.at ? formatDate(line.at) : '—'}
        </p>
        <p className="text-text-muted m-0 text-[0.68rem]">
          {formatStoreClockAmPm(line.at)}
        </p>
      </div>
      <div className="border-border bg-bg min-w-0 flex-1 rounded-xl border">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-4 py-3 lg:flex-nowrap">
          <div className="flex min-w-0 items-center gap-3 lg:w-64 lg:shrink-0">
            <span
              aria-hidden="true"
              className="bg-accent-tint text-accent flex size-9 shrink-0 items-center justify-center rounded-xl"
            >
              <ChangeIcon action={line.action} width={17} height={17} />
            </span>
            <p
              className="m-0 truncate text-[0.82rem] leading-snug font-bold"
              title={title}
            >
              {title}
            </p>
          </div>
          <p
            className="border-border m-0 min-w-0 flex-1 text-[0.82rem] break-words lg:border-l lg:pl-4"
            title={line.summary}
          >
            {line.summary || <span className="text-text-muted">—</span>}
          </p>
          <span className="border-border flex min-w-0 items-center gap-2 text-[0.76rem] lg:w-40 lg:shrink-0 lg:border-l lg:pl-4">
            <UsersIcon
              width={16}
              height={16}
              className="text-text-muted shrink-0"
              aria-hidden="true"
            />
            <span className="truncate" title={line.by}>
              {line.by || '—'}
            </span>
          </span>
          {entries.length > 0 && (
            <button
              type="button"
              aria-expanded={open}
              aria-label={`${open ? 'Hide' : 'Show'} details of ${title}`}
              onClick={() => setOpen(!open)}
              className="text-text-muted hover:text-text ml-auto flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent"
            >
              <ChevronDownIcon
                width={17}
                height={17}
                className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
              />
            </button>
          )}
        </div>
        {open && (
          <dl className="border-border m-0 grid grid-cols-2 gap-x-5 gap-y-2 border-t px-4 py-2.5 text-[0.74rem] md:grid-cols-4">
            {entries.map(([key, value]) => (
              <div key={key} className="min-w-0">
                <dt className="text-text-muted text-[0.66rem] font-bold tracking-wide uppercase">
                  {humanize(key)}
                </dt>
                <dd className="m-0 mt-0.5 text-[0.82rem] font-medium break-words whitespace-pre-wrap">
                  {valueText(value)}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </li>
  )
}

/**
 * A price list's **Activity** tab (`GET …/history`, the changes made in the CRM, newest first), laid out
 * like a product's Activity tab: a record count, a timeline that scrolls inside its card and the shared
 * pagination. Asked for only when the tab is opened. Every word is the backend's, shown as text.
 */
export function PriceActivityPanel({ code, kind }: { code: string; kind: PriceKind }) {
  const activity = usePriceHistory(code, kind, true)
  const { data, paging } = activity
  const items = data?.items ?? []

  let body: ReactNode
  if (activity.error) {
    body = (
      <Message>
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load activity</p>
          <p>{activity.error}</p>
        </div>
        <button
          type="button"
          className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold"
          onClick={activity.retry}
        >
          Try again
        </button>
      </Message>
    )
  } else if (!activity.isPending && items.length === 0) {
    body = (
      <Message>
        <SearchIcon width={28} height={28} />
        <div>
          <p className="text-text font-semibold">No activity found</p>
          <p>Nothing has been changed on this list in the CRM yet.</p>
        </div>
      </Message>
    )
  } else {
    body = (
      <ol
        aria-busy={activity.isPending || activity.isShowingPrevious}
        className={`m-0 list-none p-5 transition-opacity duration-150 lg:min-h-0 lg:flex-1 lg:overflow-y-auto ${
          activity.isShowingPrevious ? 'opacity-60' : ''
        }`}
      >
        {activity.isPending
          ? Array.from({ length: SKELETON_ROWS }, (_, index) => (
              <li
                key={index}
                aria-hidden="true"
                className="border-border bg-surface mb-2.5 ml-6 h-14 animate-pulse rounded-xl border"
              />
            ))
          : items.map((line, index) => (
              <ActivityRow key={`${line.at}-${index}`} line={line} />
            ))}
      </ol>
    )
  }

  return (
    <div className="flex flex-col lg:min-h-0 lg:flex-1">
      <section
        aria-label="Price list activity"
        className="border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1"
      >
        <div
          aria-hidden="true"
          className={`bg-accent absolute inset-x-0 top-0 z-[2] h-0.5 origin-left transition-opacity duration-200 ${
            activity.isFetching && !activity.isPending
              ? 'animate-pulse opacity-100'
              : 'opacity-0'
          }`}
        />
        <div className="border-border flex items-center justify-between gap-4 border-b px-4 py-2.5">
          <h3 className="m-0 text-[0.86rem] font-semibold">
            {data ? data.total.toLocaleString('en-GB') : '—'} Activity{' '}
            {data?.total === 1 ? 'Record' : 'Records'}
          </h3>
        </div>
        {body}
        {data && data.total > 0 && (
          <PaginationFooter
            page={data.page}
            pageSize={paging.pageSize}
            total={data.total}
            totalPages={data.totalPages}
            onPageChange={(page) => activity.setPaging({ page })}
            onPageSizeChange={(pageSize) => activity.setPaging({ pageSize })}
          />
        )}
      </section>
    </div>
  )
}
