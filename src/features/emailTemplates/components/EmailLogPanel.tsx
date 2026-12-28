import { useState } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { DateRangePicker } from '../../../components/ui/DateRangePicker.tsx'
import {
  CalendarIcon,
  ChevronDownIcon,
  EyeIcon,
  FilterIcon,
  MailIcon,
  PaperclipIcon,
  SearchIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { SelectField, type SelectOption } from '../../../components/ui/SelectField.tsx'
import { ROW_ACTION, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import type { EmailLogItem } from '../../../lib/api/emailLog.ts'
import { formatDateTimeAmPm } from '../../../lib/format.ts'
import { MAX_TEXT } from '../../../lib/inputLimits.ts'
import {
  hasEmailLogFilters,
  useEmailLog,
  useEmailLogSenders,
  useEmailLogTypes,
  type EmailLogFilters,
} from '../hooks/useEmailLog.ts'
import { EmailLogPreview } from './EmailLogPreview.tsx'
import { LoadError } from './shared.tsx'
import { CARD } from './styles.ts'

const TH =
  'bg-table-head text-text border-border-strong border-b px-3 py-3 text-left text-[0.7rem] font-bold tracking-wide uppercase'
const TD = 'border-border border-b px-3 py-2.5 align-top'

const statusTone = (status: string | null | undefined) =>
  status === 'failed' ? 'danger' : 'success'
const statusLabel = (status: string | null | undefined) =>
  status === 'failed' ? 'Failed' : 'Sent'

/** Who sent it: the backend's own label, else the user's name, else "Automatic". */
const senderOf = (item: EmailLogItem) =>
  item.sent_by_label || item.sent_by?.full_name || 'Automatic'

function StatusPill({ status }: { status: string | null | undefined }) {
  return (
    <Badge tone={statusTone(status)} className="w-20 justify-center">
      {statusLabel(status)}
    </Badge>
  )
}

/**
 * HRMS → Email management → Email log: every email the CRM sent or tried to send — a status strip
 * with counts, search and filters, a table (cards on a phone) and a side panel that previews the
 * chosen email. Everything is the server's work; the page only asks (`GET /email-log`) once opened.
 */
export function EmailLogPanel({ visible }: { visible: boolean }) {
  const { filters, change, reset, query } = useEmailLog(visible)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const [openId, setOpenId] = useState<string | number | null>(null)
  const [search, setSearch] = useDebouncedField(filters.search, (value) =>
    change({ search: value }),
  )
  const types = useEmailLogTypes(filtersOpen)
  const senders = useEmailLogSenders(filtersOpen)

  const data = query.data
  const counts = data?.counts
  const items = data?.items ?? []
  const filtered = hasEmailLogFilters(filters)

  const count = (key: 'all' | 'sent' | 'failed') =>
    counts?.[key] == null ? '' : ` (${counts[key].toLocaleString('en-GB')})`
  const statusOptions: SelectOption[] = [
    { value: '', label: `All emails${count('all')}` },
    { value: 'sent', label: `Sent${count('sent')}` },
    { value: 'failed', label: `Failed${count('failed')}` },
  ]
  const typeOptions: SelectOption[] = [
    { value: '', label: 'All types' },
    ...(types.data ?? []).map((t) => ({ value: t.key, label: t.label })),
  ]
  const senderOptions: SelectOption[] = [
    { value: '', label: 'Everyone' },
    { value: 'automatic', label: 'Automatic (no one)' },
    ...(senders.data?.items ?? []).map((user) => ({
      value: user.id,
      label: user.full_name || user.email,
    })),
  ]

  return (
    <div className="flex flex-col gap-3 lg:min-h-0 lg:flex-1">
      <HeaderRefresh
        visible={visible}
        refreshing={query.isFetching}
        onRefresh={() => void query.refetch()}
      />

      <section
        aria-label="Email log filters"
        className={`${CARD} flex flex-col gap-3 p-3`}
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="border-border bg-surface focus-within:border-accent flex h-11 min-w-0 items-center gap-2.5 rounded-lg border px-3.5 lg:flex-1">
            <SearchIcon className="text-text-muted shrink-0" />
            <input
              type="search"
              aria-label="Search emails"
              placeholder="Search subject, address or name"
              maxLength={MAX_TEXT}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="text-text placeholder:text-text-muted min-w-0 flex-1 border-none bg-transparent text-[0.9rem] outline-none [&::-webkit-search-cancel-button]:hidden"
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-text flex items-center gap-1.5 text-[0.82rem] font-semibold whitespace-nowrap">
              <CalendarIcon width={16} height={16} className="text-text-muted" />
              Sent date
            </span>
            <div className="min-w-0">
              <DateRangePicker
                label="Sent date (UK time)"
                from={filters.from}
                to={filters.to}
                onChange={({ from, to }) => change({ from, to })}
              />
            </div>
            <button
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen(!filtersOpen)}
              className="border-border bg-bg text-text hover:border-accent flex h-10 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-[0.82rem] font-semibold transition-colors"
            >
              <FilterIcon width={16} height={16} />
              Filters
              <ChevronDownIcon
                width={14}
                height={14}
                className={`transition-transform ${filtersOpen ? 'rotate-180' : ''}`}
              />
            </button>
            <button
              type="button"
              onClick={() => {
                reset()
                setSearch('')
              }}
              disabled={!filtered}
              className={`flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 ${
                filtered
                  ? 'border-danger text-danger hover:bg-danger-bg'
                  : 'border-border text-text-muted hover:border-danger hover:text-danger'
              }`}
            >
              <XIcon width={14} height={14} />
              Clear All
            </button>
          </div>
        </div>

        {filtersOpen && (
          <div className="border-border grid grid-cols-1 items-end gap-3 border-t pt-3 sm:grid-cols-2 xl:grid-cols-3">
            <SelectField
              compact
              id="email-log-status"
              label="Status"
              value={filters.status}
              options={statusOptions}
              onChange={(status) => change({ status: status as '' | 'sent' | 'failed' })}
            />
            <SelectField
              compact
              id="email-log-type"
              label="Email type"
              value={filters.kind}
              options={typeOptions}
              onChange={(kind) => change({ kind })}
            />
            <SelectField
              compact
              id="email-log-sender"
              label="Sent by"
              value={filters.sentBy}
              options={senderOptions}
              onChange={(sentBy) => change({ sentBy })}
            />
          </div>
        )}
      </section>

      <section
        aria-label="Email log"
        aria-busy={query.isFetching}
        className={`${CARD} flex flex-col overflow-hidden lg:min-h-0 lg:flex-1`}
      >
        {query.isError && !data ? (
          <div className="p-4">
            <LoadError
              error={toUserMessage(query.error)}
              onRetry={() => void query.refetch()}
            />
          </div>
        ) : query.isPending ? (
          <div role="status" className="flex flex-col gap-3 p-4">
            <span className="sr-only">Loading emails</span>
            {Array.from({ length: 6 }, (_, i) => (
              <div key={i} className="bg-accent-tint/60 h-9 animate-pulse rounded-md" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center gap-2 px-4 py-14 text-center">
            <MailIcon width={32} height={32} className="text-text-muted" />
            <strong>No emails found</strong>
            <span className="text-text-muted">Nothing matches the current filters.</span>
          </div>
        ) : (
          <>
            {query.isError && (
              <div className="p-3">
                <LoadError
                  error={toUserMessage(query.error)}
                  onRetry={() => void query.refetch()}
                />
              </div>
            )}
            <div
              className={`hidden min-h-0 flex-1 overflow-auto lg:block ${query.isFetching ? 'opacity-60' : ''}`}
            >
              <table className="relative w-full min-w-[900px] table-fixed border-separate border-spacing-0 text-[0.85rem]">
                <thead className="sticky top-0 z-10">
                  <tr>
                    <th scope="col" className={`${TH} w-[14%]`}>
                      Date &amp; time
                    </th>
                    <th scope="col" className={`${TH} w-[16%]`}>
                      Email
                    </th>
                    <th scope="col" className={`${TH} w-[27%]`}>
                      Subject
                    </th>
                    <th scope="col" className={`${TH} w-[19%]`}>
                      Recipient
                    </th>
                    <th scope="col" className={`${TH} w-[10%]`}>
                      Sent by
                    </th>
                    <th scope="col" className={`${TH} w-[9%] text-center`}>
                      Status
                    </th>
                    <th scope="col" className={`${TH} w-[5%] text-center`}>
                      <span className="sr-only">View</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr
                      key={item.id}
                      className={`hover:bg-accent-tint/60 ${openId === item.id ? 'bg-accent-tint' : ''}`}
                    >
                      <td className={TD}>
                        {item.sent_at ? formatDateTimeAmPm(item.sent_at) : '—'}
                      </td>
                      <td className={TD}>
                        <Badge>{item.kind_label || item.kind || '—'}</Badge>
                      </td>
                      <td className={TD}>
                        <button
                          type="button"
                          onClick={() => setOpenId(item.id)}
                          title={item.subject ?? ''}
                          className="text-text block max-w-full cursor-pointer truncate border-none bg-transparent p-0 text-left font-bold hover:underline"
                        >
                          {item.subject || '(no subject)'}
                        </button>
                        {item.preview && (
                          <span
                            title={item.preview}
                            className="text-text-muted block truncate text-[0.78rem]"
                          >
                            {item.preview}
                          </span>
                        )}
                        {item.status === 'failed' && item.error && (
                          <span
                            title={item.error}
                            className="text-danger block truncate text-[0.78rem] font-semibold"
                          >
                            {item.error}
                          </span>
                        )}
                      </td>
                      <td className={TD}>
                        <span className="block truncate font-semibold">
                          {item.to_name || '—'}
                        </span>
                        <span
                          title={item.to_email ?? ''}
                          className="text-text-muted block truncate text-[0.78rem]"
                        >
                          {item.to_email}
                        </span>
                      </td>
                      <td className={`${TD} truncate`}>{senderOf(item)}</td>
                      <td className={`${TD} text-center`}>
                        <StatusPill status={item.status} />
                      </td>
                      <td className={`${TD} text-center`}>
                        <button
                          type="button"
                          aria-label={`View email: ${item.subject ?? item.id}`}
                          onClick={() => setOpenId(item.id)}
                          className={ROW_ACTION}
                        >
                          <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className={`lg:hidden ${query.isFetching ? 'opacity-60' : ''}`}>
              {items.map((item) => (
                <li key={item.id} className="border-border border-b last:border-b-0">
                  <button
                    type="button"
                    aria-label={`View email: ${item.subject ?? item.id}`}
                    onClick={() => setOpenId(item.id)}
                    className="hover:bg-accent-tint/60 text-text flex w-full cursor-pointer flex-col gap-1.5 border-none bg-transparent px-3.5 py-3 text-left"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <strong className="leading-snug">
                        {item.subject || '(no subject)'}
                      </strong>
                      <StatusPill status={item.status} />
                    </span>
                    {item.preview && (
                      <span className="text-text-muted text-[0.8rem]">
                        {item.preview}
                      </span>
                    )}
                    {item.status === 'failed' && item.error && (
                      <span className="text-danger text-[0.8rem] font-semibold">
                        {item.error}
                      </span>
                    )}
                    <span className="text-text-muted flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[0.78rem]">
                      <Badge>{item.kind_label || item.kind || '—'}</Badge>
                      <span>To {item.to_name || item.to_email}</span>
                      {item.sent_at && <span>{formatDateTimeAmPm(item.sent_at)}</span>}
                      <span>{senderOf(item)}</span>
                      {(item.attachments?.length ?? 0) > 0 && (
                        <PaperclipIcon width={13} height={13} />
                      )}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <PaginationFooter
              compact
              page={data?.page ?? filters.page}
              pageSize={data?.page_size ?? filters.pageSize}
              total={data?.total ?? 0}
              totalPages={data?.total_pages ?? 1}
              onPageChange={(page) => change({ page })}
              onPageSizeChange={(pageSize) => change({ pageSize })}
            />
          </>
        )}
      </section>

      {openId !== null && (
        <EmailLogPreview
          id={openId}
          row={items.find((item) => item.id === openId) ?? null}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  )
}

export type { EmailLogFilters }
