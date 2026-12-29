import { useEffect, useState, type ReactNode } from 'react'
import { Badge } from '../../../components/ui/Badge.tsx'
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

function Fact({
  label,
  icon: Icon,
  children,
}: {
  label: string
  icon: (props: { width?: number; height?: number }) => ReactNode
  children: ReactNode
}) {
  return (
    <div className="border-border bg-bg flex min-w-0 items-start gap-3 rounded-xl border p-4">
      <span className="bg-accent-tint text-accent flex size-11 shrink-0 items-center justify-center rounded-lg">
        <Icon width={22} height={22} />
      </span>
      <div className="min-w-0">
        <div className="text-text-muted text-[0.82rem]">{label}</div>
        <div className="mt-0.5 text-[0.95rem] font-bold break-words">{children}</div>
      </div>
    </div>
  )
}

/** "0 6 * * *" → "06:00"; anything that isn't a plain daily time is left as the backend wrote it. */
function timeOfSchedule(schedule: string | null | undefined): string {
  const parts = (schedule ?? '').trim().split(/\s+/)
  if (parts.length >= 2 && /^\d{1,2}$/.test(parts[0]) && /^\d{1,2}$/.test(parts[1])) {
    return `${parts[1].padStart(2, '0')}:${parts[0].padStart(2, '0')}`
  }
  return schedule?.trim() || '—'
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
  const [tab, setTab] = useState<'overview' | 'calls' | 'sync'>('overview')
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
    { id: 'overview' as const, label: 'Overview', count: null as number | null },
    { id: 'calls' as const, label: 'Calls', count: counts?.all ?? null },
    ...(showSync
      ? [{ id: 'sync' as const, label: 'Sync runs', count: syncRuns.length }]
      : []),
  ]

  return (
    <div className="flex flex-col gap-4">
      <article className={CARD}>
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
          className="bg-surface flex flex-col gap-5 p-4 sm:p-5"
        >
          {tab === 'overview' && (
            <>
              {job.switched_on === false && job.off_reasons?.length ? (
                <ul className="m-0 flex list-none flex-col gap-2 p-0">
                  {job.off_reasons.map((reason, index) => (
                    <li
                      key={index}
                      role="alert"
                      className="border-warning/30 bg-warning-bg text-warning flex items-center gap-3 rounded-xl border px-4 py-3 text-[0.92rem] font-semibold"
                    >
                      <AlertTriangleIcon
                        width={22}
                        height={22}
                        className="text-danger shrink-0"
                      />
                      {reason}
                    </li>
                  ))}
                </ul>
              ) : null}

              {job.what && (
                <div className="flex items-start gap-3">
                  <span className="bg-accent-tint text-accent flex size-12 shrink-0 items-center justify-center rounded-lg">
                    <LayersIcon width={24} height={24} />
                  </span>
                  <div className="max-w-3xl">
                    <h3 className="m-0 text-[1.05rem] font-bold">What this job does</h3>
                    <p className="text-text-muted m-0 mt-1 text-[0.92rem] leading-relaxed">
                      {job.what}
                    </p>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3">
                <Fact label="Schedule" icon={CalendarIcon}>
                  {job.when || '—'}
                </Fact>
                <Fact label="Next run" icon={PlayIcon}>
                  {when(job.next_run_local)}
                </Fact>
                <Fact label="Last called" icon={ClockIcon}>
                  <span className="flex flex-wrap items-center gap-2">
                    {when(job.last_called_at)}
                    {job.last_status && (
                      <Badge tone={runTone(job.last_status)}>
                        {plainWord(job.last_status)}
                      </Badge>
                    )}
                  </span>
                  {job.last_message && (
                    <span className="text-text-muted mt-1 block text-[0.82rem] font-normal">
                      {job.last_message}
                    </span>
                  )}
                </Fact>
                <Fact label="Last success" icon={CheckCircleIcon}>
                  {when(job.last_success_at)}
                </Fact>
                <Fact label="Last 7 days" icon={BarChartIcon}>
                  {sevenDaysText(job)}
                </Fact>
              </div>

              {job.entries && job.entries.length > 0 && (
                <section
                  aria-label="Scheduled times"
                  className="border-border bg-bg rounded-xl border p-4"
                >
                  <h3 className="m-0 flex items-center gap-2 text-[1.05rem] font-bold">
                    <CalendarIcon width={20} height={20} />
                    Scheduled times ({job.entries.length})
                  </h3>
                  <ul className="m-0 mt-3 grid list-none grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))] gap-3 p-0">
                    {job.entries.map((entry, index) => (
                      <li
                        key={index}
                        title={entry.path ?? undefined}
                        className="bg-surface flex items-center gap-3 rounded-lg px-4 py-3"
                      >
                        <ClockIcon
                          width={20}
                          height={20}
                          className="text-accent shrink-0"
                        />
                        <span className="text-[0.95rem] font-bold">
                          {timeOfSchedule(entry.schedule)}
                          {/UTC/i.test(job.when ?? '') ? ' UTC' : ''}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}

          {tab === 'calls' && (
            <section aria-label="Calls of this job" className={`${CARD} flex flex-col`}>
              <div className="border-border flex flex-wrap items-center gap-3 border-b p-3 sm:px-4">
                <div className="w-full sm:w-56">
                  <SelectField
                    id="cron-run-status"
                    label="Status"
                    hideLabel
                    compact
                    value={filters.status}
                    options={statusOptions}
                    onChange={(status) =>
                      view.setFilters({ status: status as typeof filters.status })
                    }
                  />
                </div>
                <span className="text-text flex items-center gap-1.5 text-[0.82rem] font-semibold whitespace-nowrap">
                  <CalendarIcon width={16} height={16} className="text-text-muted" />
                  Called date
                </span>
                <div className="min-w-0">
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
                <p className="text-text-muted m-0 px-4 py-12 text-center text-[0.9rem]">
                  {view.hasFilters
                    ? 'No calls match these filters.'
                    : 'This job has not been called yet.'}
                </p>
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
                                <Badge tone={runTone(run.status)}>{runLabel(run)}</Badge>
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
          )}

          {tab === 'sync' && showSync && (
            <>
              <section aria-label="Recent sync runs" className={`${CARD} flex flex-col`}>
                <div className="border-border bg-accent-tint/40 border-b px-4 py-3">
                  <h2 className="m-0 text-[1rem]">Recent sync runs</h2>
                  <p className="text-text-muted m-0 mt-0.5 text-[0.78rem]">
                    The last sync runs of this job, including ones from before this log
                    started.
                  </p>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[760px] border-collapse text-[0.85rem]">
                    <thead>
                      <tr>
                        <th className={TH}>Started at</th>
                        <th className={TH}>Took</th>
                        <th className={TH}>Status</th>
                        <th className={TH}>Started by</th>
                        <th className={`${TH} text-right`}>Records read</th>
                        <th className={`${TH} text-right`}>Records written</th>
                        <th className={TH}>Note</th>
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
