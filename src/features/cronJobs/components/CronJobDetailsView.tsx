import { useEffect, useState } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
import { KpiCards } from '../../../components/ui/KpiCards.tsx'
import { DateRangePicker } from '../../../components/ui/DateRangePicker.tsx'
import {
  DetailsHeader,
  HeaderChip,
  HeaderTile,
  StatusPill,
} from '../../../components/ui/DetailsHeader.tsx'
import {
  AlertTriangleIcon,
  BarChartIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  LayersIcon,
  ListChecksIcon,
  MailIcon,
  PhoneIcon,
  PlayIcon,
  RefreshIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import { SelectField, type SelectOption } from '../../../components/ui/SelectField.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import type { CronJob, CronRun } from '../../../lib/api/cronJobs.ts'
import { CRON_RUN_STATUSES } from '../../../lib/api/cronJobs.ts'
import { useCronJobDetail } from '../hooks/useCronJobDetail.ts'
import {
  healthText,
  healthTone,
  numbersOf,
  plainText,
  plainWord,
  runTone,
  took,
  when,
} from '../utils/format.ts'

const CARD = 'border-border bg-bg overflow-hidden rounded-2xl border'
const TH =
  'bg-table-head text-text border-border-strong border-b px-3.5 py-3 text-left text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase'
const TD = 'border-border border-b px-3.5 py-2.5 align-top'

const TAB_LABELS: Record<string, string> = {
  '': 'All',
  done: 'Done',
  partial: 'Partly done',
  skipped: 'Skipped',
  failed: 'Failed',
}

function Numbers({ items }: { items: unknown[] | null | undefined }) {
  const lines = numbersOf(items)
  if (lines.length === 0) return <span className="text-text-muted">—</span>
  return (
    <span className="flex flex-col text-[0.8rem]">
      {lines.map((line, index) => (
        <span key={index}>{line}</span>
      ))}
    </span>
  )
}

const TestTag = () => (
  <span className="border-border text-text-muted ml-2 rounded border px-1.5 py-px text-[0.68rem] font-bold">
    Test
  </span>
)

const runLabel = (run: CronRun) =>
  run.status_label?.trim() || plainWord(run.status) || '—'

function sevenDaysText(job: CronJob): string {
  const seven = job.last_7_days
  if (!seven || !seven.runs) return '—'
  const parts = [`${seven.runs} ${seven.runs === 1 ? 'run' : 'runs'}`]
  if (seven.done) parts.push(`${seven.done} done`)
  if (seven.partial) parts.push(`${seven.partial} partly done`)
  if (seven.skipped) parts.push(`${seven.skipped} skipped`)
  if (seven.failed) parts.push(`${seven.failed} failed`)
  return parts.join(' · ')
}

interface CronJobDetailsViewProps {
  jobKey: string
  /** The row the list already read: draws the header while the full record loads. */
  preview: CronJob | null
  onBack: () => void
  /** The job's name, once known — names its tab. */
  onLoaded: (key: string, label: string) => void
}

/**
 * One cron job's page, in place of the list and laid out like a product's: the shared header (a tile,
 * the name, its health, key / group / on-off chips, **Back to list**), what the job does and when it
 * is scheduled, then the log of its calls — tabs with counts (All / Done / Partly done / Skipped /
 * Failed), the date range and "hide manual test calls", a table (cards on a phone) with the shared
 * pagination — and, for a Shopify sync, its recent sync runs. Everything is the server's work.
 */
export function CronJobDetailsView({
  jobKey,
  preview,
  onBack,
  onLoaded,
}: CronJobDetailsViewProps) {
  const view = useCronJobDetail(jobKey)
  const [tab, setTab] = useState<'overview' | 'sync'>('overview')
  const [syncPage, setSyncPage] = useState(1)
  const [syncPageSize, setSyncPageSize] = useState(10)
  const isDesktop = useMediaQuery('(min-width: 768px)')
  const { detail, filters } = view
  const job = detail?.job ?? preview

  const loadedLabel = detail?.job.label ?? null
  useEffect(() => {
    if (loadedLabel) onLoaded(jobKey, loadedLabel)
  }, [jobKey, loadedLabel, onLoaded])

  if (!job) {
    return (
      <article className={`${CARD} flex flex-col`}>
        <DetailsHeader
          visual={
            <HeaderTile>
              <ClockIcon width={26} height={26} />
            </HeaderTile>
          }
          title={`Cron job ${jobKey}`}
          onBack={onBack}
        />
        <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
          {view.isPending ? (
            <p role="status">Loading…</p>
          ) : (
            <>
              <AlertTriangleIcon width={28} height={28} className="text-warning" />
              <p className="text-text m-0 font-semibold">
                {view.notFound ? 'Cron job not found' : "Couldn't load this cron job"}
              </p>
              {view.error && <p className="m-0">{view.error}</p>}
              {!view.notFound && (
                <button
                  type="button"
                  onClick={view.retry}
                  className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold"
                >
                  Try again
                </button>
              )}
            </>
          )}
        </div>
      </article>
    )
  }

  const counts = detail?.counts
  const tabs = ['', ...CRON_RUN_STATUSES] as const
  const countOf = (tab: string) => (tab === '' ? counts?.all : counts?.[tab as 'done'])
  const runs = detail?.runs ?? []
  const syncRuns = detail?.sync_runs ?? []
  const syncPages = Math.max(1, Math.ceil(syncRuns.length / syncPageSize))
  const syncShown = Math.min(syncPage, syncPages)
  const syncRows = syncRuns.slice(
    (syncShown - 1) * syncPageSize,
    syncShown * syncPageSize,
  )
  const statusOptions: SelectOption[] = tabs.map((tab) => {
    const count = countOf(tab)
    const suffix =
      count === null || count === undefined ? '' : ` (${count.toLocaleString('en-GB')})`
    return {
      value: tab,
      label: `${tab === '' ? 'All calls' : TAB_LABELS[tab]}${suffix}`,
    }
  })
  const dim = view.isShowingPrevious ? 'opacity-60' : ''

  const showSync = job.group === 'shopify_sync' || syncRuns.length > 0
  const tabList = [
    { id: 'overview' as const, label: 'Overview', count: counts?.all ?? null },
    ...(showSync
      ? [{ id: 'sync' as const, label: 'Sync runs', count: syncRuns.length }]
      : []),
  ]

  const offReasons = job.switched_on === false ? (job.off_reasons ?? []) : []

  return (
    <div
      className={`flex flex-col gap-4 ${tab === 'sync' ? 'lg:h-full lg:min-h-0' : ''}`}
    >
      <article
        className={`${CARD} ${tab === 'sync' ? 'flex flex-col lg:min-h-0 lg:flex-1' : ''}`}
      >
        <DetailsHeader
          visual={
            <HeaderTile>
              <ClockIcon width={26} height={26} />
            </HeaderTile>
          }
          title={job.label || job.key}
          status={<StatusPill label={healthText(job)} tone={healthTone(job.health)} />}
          chips={
            <>
              <HeaderChip icon={ListChecksIcon} label="Key" showLabel>
                <span className="font-mono text-[0.82rem]">{job.key}</span>
              </HeaderChip>
              {job.group && (
                <HeaderChip icon={ListChecksIcon} label="Group" showLabel>
                  {plainWord(job.group)}
                </HeaderChip>
              )}
              <HeaderChip icon={RefreshIcon} label="Switched" showLabel>
                {job.switched_on === false ? 'Off' : 'On'}
              </HeaderChip>
              {view.isFetching && (
                <HeaderChip label="Updating">
                  <span role="status">Updating…</span>
                </HeaderChip>
              )}
            </>
          }
          actions={
            offReasons.length > 0 ? (
              <p
                role="alert"
                className="border-warning/30 bg-warning-bg text-warning m-0 flex max-w-full min-w-0 items-center gap-2 rounded-lg border px-3 py-1.5 text-[0.76rem] leading-snug font-semibold whitespace-nowrap"
              >
                <AlertTriangleIcon
                  width={14}
                  height={14}
                  className="text-danger shrink-0"
                />
                <span className="truncate" title={offReasons.join(' ')}>
                  {offReasons.join(' ')}
                </span>
              </p>
            ) : undefined
          }
          onBack={onBack}
        />

        <div
          role="tablist"
          aria-label="Sections"
          className="border-border mx-4 flex shrink-0 [scrollbar-width:none] gap-1 overflow-x-auto border-b sm:mx-5 [&::-webkit-scrollbar]:hidden"
        >
          {tabList.map((item) => {
            const selected = item.id === tab
            return (
              <button
                key={item.id}
                id={`cron-tab-${item.id}`}
                role="tab"
                type="button"
                aria-selected={selected}
                aria-controls="cron-tabpanel"
                onClick={() => setTab(item.id)}
                className={`-mb-px flex shrink-0 cursor-pointer items-center gap-2 border-0 border-b-2 bg-transparent px-4 py-3 text-[0.88rem] font-semibold whitespace-nowrap transition-colors ${
                  selected
                    ? 'border-accent text-text'
                    : 'text-text-muted hover:text-text border-transparent'
                }`}
              >
                {item.label}
                {item.count !== null && (
                  <span className="text-text-muted text-[0.85rem] font-semibold">
                    {item.count.toLocaleString('en-GB')}
                  </span>
                )}
              </button>
            )
          })}
        </div>

        <div
          id="cron-tabpanel"
          role="tabpanel"
          aria-labelledby={`cron-tab-${tab}`}
          className={`bg-surface flex flex-col gap-3 p-3 sm:p-4 ${tab === 'sync' ? 'lg:min-h-0 lg:flex-1' : ''}`}
        >
          {tab === 'overview' && (
            <>
              {job.what && (
                <div className="border-border bg-bg flex items-center gap-2.5 rounded-xl border px-3 py-2">
                  <span className="bg-accent-tint text-accent flex size-8 shrink-0 items-center justify-center rounded-lg">
                    <LayersIcon width={16} height={16} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="m-0 text-[0.88rem] font-bold">What this job does</h3>
                    <p className="text-text-muted m-0 text-[0.78rem] leading-snug">
                      {job.what}
                    </p>
                  </div>
                </div>
              )}

              <KpiCards
                compact
                oneRowFromLg
                items={[
                  { label: 'Schedule', value: job.when || '—', icon: CalendarIcon },
                  { label: 'Next run', value: when(job.next_run_local), icon: PlayIcon },
                  {
                    label: 'Last called',
                    value: when(job.last_called_at),
                    note: job.last_status ? plainWord(job.last_status) : undefined,
                    hint: job.last_message || undefined,
                    icon: ClockIcon,
                  },
                  {
                    label: 'Last success',
                    value: when(job.last_success_at),
                    icon: CheckCircleIcon,
                  },
                  { label: 'Last 7 days', value: sevenDaysText(job), icon: BarChartIcon },
                ]}
              />
            </>
          )}

          {tab === 'overview' && (
            <>
              <hr className="border-border m-0" />
              <section aria-label="Calls of this job" className={`${CARD} flex flex-col`}>
                <h3 className="border-border m-0 flex items-center gap-2 border-b px-3 py-2 text-[0.9rem] font-bold">
                  <PhoneIcon width={16} height={16} className="text-accent" />
                  Calls ({(counts?.all ?? 0).toLocaleString('en-GB')})
                </h3>
                <div className="border-border flex flex-wrap items-center gap-3 border-b p-3 sm:px-4">
                  <div className="border-border bg-bg focus-within:border-accent hover:border-accent flex h-10 w-full items-center rounded-lg border pl-3 transition-colors sm:w-72 [&_select]:border-transparent [&_select]:bg-transparent">
                    <SelectField
                      id="cron-run-status"
                      label="Status"
                      icon={ListChecksIcon}
                      inline
                      value={filters.status}
                      options={statusOptions}
                      onChange={(status) =>
                        view.setFilters({ status: status as typeof filters.status })
                      }
                    />
                  </div>
                  <div className="border-border bg-bg hover:border-accent focus-within:border-accent flex h-10 min-w-0 items-center gap-2 rounded-lg border pl-3 transition-colors [&_[role=group]>div:first-child]:border-transparent! [&_[role=group]>div:first-child]:outline-none!">
                    <span className="text-text flex items-center gap-1.5 text-[0.82rem] font-semibold whitespace-nowrap">
                      <CalendarIcon width={16} height={16} className="text-text-muted" />
                      Called date:
                    </span>
                    <DateRangePicker
                      label="Called date (UK time)"
                      from={filters.from}
                      to={filters.to}
                      onChange={({ from, to }) => view.setFilters({ from, to })}
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 text-[0.84rem]">
                    <input
                      type="checkbox"
                      checked={!filters.includeTests}
                      onChange={(event) =>
                        view.setFilters({ includeTests: !event.target.checked })
                      }
                      className="accent-accent h-4 w-4"
                    />
                    Hide manual test calls
                  </label>
                  <button
                    type="button"
                    onClick={view.resetFilters}
                    disabled={!view.hasFilters}
                    className={`flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-3 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50 ${
                      view.hasFilters
                        ? 'border-danger text-danger hover:bg-danger-bg'
                        : 'border-border text-text-muted hover:border-danger hover:text-danger'
                    }`}
                  >
                    <XIcon width={14} height={14} />
                    Clear All
                  </button>
                </div>

                {view.error ? (
                  <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-12 text-center text-[0.9rem]">
                    <p className="text-text m-0 font-semibold">
                      Couldn&apos;t load the calls
                    </p>
                    <p className="m-0">{view.error}</p>
                    <button
                      type="button"
                      onClick={view.retry}
                      className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold"
                    >
                      Try again
                    </button>
                  </div>
                ) : !view.isPending && runs.length === 0 ? (
                  <div className="bg-accent-tint/40 flex flex-col items-center gap-2 px-4 py-12 text-center">
                    <span className="bg-accent-tint text-accent flex size-16 items-center justify-center rounded-2xl">
                      <MailIcon width={32} height={32} />
                    </span>
                    <p className="m-0 mt-1 text-[1.05rem] font-bold">
                      {view.hasFilters
                        ? 'No calls match these filters.'
                        : 'This job has not been called yet.'}
                    </p>
                    {!view.hasFilters && (
                      <p className="text-text-muted m-0 text-[0.88rem]">
                        When the cron job runs (manually or on schedule), the call details
                        will appear here.
                      </p>
                    )}
                  </div>
                ) : isDesktop ? (
                  <div
                    aria-busy={view.isPending}
                    className="max-h-[min(70svh,720px)] overflow-auto"
                  >
                    <table
                      className={`w-full min-w-[860px] border-collapse text-[0.85rem] transition-opacity ${dim}`}
                    >
                      <thead>
                        <tr>
                          <th className={`${TH} sticky top-0`}>Called at</th>
                          <th className={`${TH} sticky top-0`}>Took</th>
                          <th className={`${TH} sticky top-0`}>Status</th>
                          <th className={`${TH} sticky top-0`}>Message</th>
                          <th className={`${TH} sticky top-0`}>Numbers</th>
                        </tr>
                      </thead>
                      <tbody>
                        {view.isPending
                          ? Array.from({ length: 6 }, (_, row) => (
                              <tr key={row} aria-hidden="true">
                                {Array.from({ length: 5 }, (_, cell) => (
                                  <td key={cell} className={TD}>
                                    <div className="bg-border/70 h-4 w-full max-w-28 animate-pulse rounded" />
                                  </td>
                                ))}
                              </tr>
                            ))
                          : runs.map((run) => (
                              <tr
                                key={run.id}
                                className="even:bg-surface hover:bg-accent-tint/60"
                              >
                                <td className={`${TD} whitespace-nowrap`}>
                                  {when(run.called_at)}
                                  {run.test && <TestTag />}
                                </td>
                                <td className={`${TD} whitespace-nowrap`}>
                                  {took(run.seconds)}
                                </td>
                                <td className={TD}>
                                  <Badge tone={runTone(run.status)}>
                                    {runLabel(run)}
                                  </Badge>
                                </td>
                                <td className={`${TD} max-w-md`}>{run.message || '—'}</td>
                                <td className={TD}>
                                  <Numbers items={run.numbers} />
                                </td>
                              </tr>
                            ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <ul className={`flex flex-col gap-2.5 p-3 ${dim}`}>
                    {runs.map((run) => (
                      <li
                        key={run.id}
                        className="border-border bg-bg flex flex-col gap-1.5 rounded-xl border p-3"
                      >
                        <span className="flex items-center justify-between gap-2">
                          <span className="text-[0.85rem] font-semibold">
                            {when(run.called_at)}
                            {run.test && <TestTag />}
                          </span>
                          <Badge tone={runTone(run.status)}>{runLabel(run)}</Badge>
                        </span>
                        <span className="text-text-muted text-[0.78rem]">
                          Took {took(run.seconds)}
                        </span>
                        {run.message && (
                          <span className="text-[0.85rem]">{run.message}</span>
                        )}
                        <Numbers items={run.numbers} />
                      </li>
                    ))}
                  </ul>
                )}

                {detail && detail.total > 0 && (
                  <PaginationFooter
                    page={detail.page}
                    pageSize={filters.pageSize}
                    total={detail.total}
                    totalPages={detail.total_pages}
                    onPageChange={(page) => view.setFilters({ page })}
                    onPageSizeChange={(pageSize) => view.setFilters({ pageSize })}
                  />
                )}
              </section>
            </>
          )}

          {tab === 'sync' && showSync && (
            <>
              <section
                aria-label="Recent sync runs"
                className={`${CARD} flex flex-col lg:min-h-0 lg:flex-1`}
              >
                <div className="border-border bg-accent-tint/40 border-b px-4 py-3">
                  <h2 className="m-0 text-[1rem]">Recent sync runs</h2>
                  <p className="text-text-muted m-0 mt-0.5 text-[0.78rem]">
                    The last sync runs of this job, including ones from before this log
                    started.
                  </p>
                </div>
                <div className="max-h-[min(70svh,720px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1">
                  <table className="w-full min-w-[760px] border-collapse text-[0.85rem]">
                    <thead>
                      <tr>
                        <th className={`${TH} sticky top-0`}>Started at</th>
                        <th className={`${TH} sticky top-0`}>Took</th>
                        <th className={`${TH} sticky top-0`}>Status</th>
                        <th className={`${TH} sticky top-0`}>Started by</th>
                        <th className={`${TH} sticky top-0 text-right`}>Records read</th>
                        <th className={`${TH} sticky top-0 text-right`}>
                          Records written
                        </th>
                        <th className={`${TH} sticky top-0`}>Note</th>
                      </tr>
                    </thead>
                    <tbody>
                      {syncRows.map((run, index) => (
                        <tr
                          key={run.id ?? index}
                          className="even:bg-surface hover:bg-accent-tint/60"
                        >
                          <td className={`${TD} whitespace-nowrap`}>
                            {when(run.started_at)}
                          </td>
                          <td className={`${TD} whitespace-nowrap`}>
                            {took(run.seconds)}
                          </td>
                          <td className={TD}>
                            {run.status ? (
                              <Badge tone={runTone(run.status)}>
                                {plainWord(run.status)}
                              </Badge>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className={TD}>{plainText(run.started_by) || '—'}</td>
                          <td className={`${TD} text-right`}>
                            {plainText(run.records_read) || '—'}
                          </td>
                          <td className={`${TD} text-right`}>
                            {plainText(run.records_written) || '—'}
                          </td>
                          <td className={`${TD} max-w-sm`}>
                            {plainText(run.note) || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <PaginationFooter
                  compact
                  page={syncShown}
                  pageSize={syncPageSize}
                  total={syncRuns.length}
                  totalPages={syncPages}
                  onPageChange={setSyncPage}
                  onPageSizeChange={(size) => {
                    setSyncPageSize(size)
                    setSyncPage(1)
                  }}
                />
              </section>
            </>
          )}
        </div>
      </article>
    </div>
  )
}
