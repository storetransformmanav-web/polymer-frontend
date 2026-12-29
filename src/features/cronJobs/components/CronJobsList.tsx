import { Link } from 'react-router-dom'
import { Badge } from '../../../components/ui/Badge.tsx'
import { AlertTriangleIcon, EyeIcon } from '../../../components/ui/icons.tsx'
import { ROW_ACTION, ROW_ACTION_ICON } from '../../../components/ui/rowActions.ts'
import { useMediaQuery } from '../../../hooks/useMediaQuery.ts'
import type { CronJob } from '../../../lib/api/cronJobs.ts'
import {
  healthText,
  healthTone,
  jobPath,
  numbersOf,
  plainWord,
  runTone,
  when,
} from '../utils/format.ts'

const TH =
  'bg-table-head text-text border-border-strong sticky top-0 z-[1] border-b px-3.5 py-3 text-left text-[0.7rem] font-bold tracking-wide whitespace-nowrap uppercase backdrop-blur'
const TD = 'border-border border-b px-3.5 py-3 align-top'
const SKELETON_ROWS = 6

const lastStatusText = (job: CronJob) =>
  job.last_status ? plainWord(job.last_status) : ''

/** The last 7 days as a thin bar (done / partly / skipped / failed) and a line of words. */
function SevenDays({ job }: { job: CronJob }) {
  const seven = job.last_7_days
  const runs = seven?.runs ?? 0
  if (!seven || runs === 0) return <span className="text-text-muted">—</span>
  const share = (n: number | null | undefined) => `${((n ?? 0) / runs) * 100}%`
  return (
    <span className="flex flex-col gap-1">
      <span
        className="bg-border flex h-2 w-32 overflow-hidden rounded-sm"
        role="img"
        aria-label={`${seven.done ?? 0} done, ${seven.partial ?? 0} partly done, ${seven.skipped ?? 0} skipped, ${seven.failed ?? 0} failed`}
      >
        <span className="bg-accent" style={{ width: share(seven.done) }} />
        <span className="bg-warning" style={{ width: share(seven.partial) }} />
        <span className="bg-text-muted" style={{ width: share(seven.skipped) }} />
        <span className="bg-danger" style={{ width: share(seven.failed) }} />
      </span>
      <span className="text-text-muted text-[0.76rem]">
        {runs} {runs === 1 ? 'run' : 'runs'}
        {seven.failed ? ` · ${seven.failed} failed` : ''}
      </span>
    </span>
  )
}

function OffReasons({ job }: { job: CronJob }) {
  if (job.switched_on !== false || !job.off_reasons?.length) return null
  return (
    <ul className="m-0 mt-1.5 flex list-none flex-col gap-1 p-0">
      {job.off_reasons.map((reason, index) => (
        <li
          key={index}
          className="bg-warning-bg text-warning w-fit max-w-full px-2 py-0.5 text-[0.76rem] font-medium"
        >
          {reason}
        </li>
      ))}
    </ul>
  )
}

function Numbers({ job }: { job: CronJob }) {
  const lines = numbersOf(job.last_run_numbers)
  if (lines.length === 0) return <span className="text-text-muted">—</span>
  return (
    <span className="flex flex-col text-[0.8rem]">
      {lines.map((line, index) => (
        <span key={index}>{line}</span>
      ))}
    </span>
  )
}

function LastCalled({ job }: { job: CronJob }) {
  const status = lastStatusText(job)
  return (
    <span className="flex flex-col items-start gap-1">
      <span className="whitespace-nowrap">{when(job.last_called_at)}</span>
      {status && <Badge tone={runTone(job.last_status)}>{status}</Badge>}
    </span>
  )
}

interface CronJobsListProps {
  jobs: CronJob[]
  isPending: boolean
  error: string | null
  /** A figure card narrowed the list: an empty list then means no job has that health. */
  filtered?: boolean
  onRetry: () => void
}

/** One row per job (cards on a phone); the name opens the job's page in this same page. */
export function CronJobsList({
  jobs,
  isPending,
  error,
  filtered = false,
  onRetry,
}: CronJobsListProps) {
  const isDesktop = useMediaQuery('(min-width: 768px)')

  if (error) {
    return (
      <div className="text-text-muted flex flex-col items-center gap-3 px-4 py-14 text-center text-[0.9rem]">
        <AlertTriangleIcon width={28} height={28} className="text-danger" />
        <div>
          <p className="text-text font-semibold">Couldn&apos;t load the cron jobs</p>
          <p>{error}</p>
        </div>
        <button
          type="button"
          onClick={onRetry}
          className="border-border bg-bg text-text hover:border-accent cursor-pointer rounded-lg border px-4 py-2 text-[0.82rem] font-semibold"
        >
          Try again
        </button>
      </div>
    )
  }

  if (!isPending && jobs.length === 0) {
    return (
      <p className="text-text-muted px-4 py-14 text-center text-[0.9rem]">
        {filtered ? 'No jobs match this card.' : 'No cron jobs are set up yet.'}
      </p>
    )
  }

  if (!isDesktop) {
    return (
      <ul aria-busy={isPending} className="flex flex-col gap-2.5 p-3">
        {isPending
          ? Array.from({ length: 4 }, (_, i) => (
              <li
                key={i}
                aria-hidden="true"
                className="border-border bg-surface h-28 animate-pulse rounded-xl border"
              />
            ))
          : jobs.map((job) => (
              <li key={job.key}>
                <Link
                  to={jobPath(job.key)}
                  className="border-border bg-bg hover:border-accent text-text flex flex-col gap-2 rounded-xl border p-3 no-underline transition-colors"
                >
                  <span className="flex items-start justify-between gap-2">
                    <strong className="text-[0.92rem]">{job.label || job.key}</strong>
                    <Badge tone={healthTone(job.health)}>{healthText(job)}</Badge>
                  </span>
                  <OffReasons job={job} />
                  <span className="text-text-muted text-[0.8rem]">{job.when || '—'}</span>
                  <span className="text-[0.8rem]">Next: {when(job.next_run_local)}</span>
                  <LastCalled job={job} />
                  <SevenDays job={job} />
                </Link>
              </li>
            ))}
      </ul>
    )
  }

  return (
    <div
      aria-busy={isPending}
      className="relative max-h-[min(68svh,760px)] overflow-auto lg:max-h-none lg:min-h-0 lg:flex-1"
    >
      <table className="w-full min-w-[1000px] border-collapse text-[0.85rem]">
        <thead>
          <tr>
            <th className={TH}>Job</th>
            <th className={TH}>Health</th>
            <th className={TH}>Schedule</th>
            <th className={TH}>Next run</th>
            <th className={TH}>Last called</th>
            <th className={TH}>Last run&apos;s numbers</th>
            <th className={TH}>Last 7 days</th>
            <th className={`${TH} text-center`}>View</th>
          </tr>
        </thead>
        <tbody>
          {isPending
            ? Array.from({ length: SKELETON_ROWS }, (_, row) => (
                <tr key={row} aria-hidden="true">
                  {Array.from({ length: 8 }, (_, cell) => (
                    <td key={cell} className={TD}>
                      <div className="bg-border/70 h-4 w-full max-w-28 animate-pulse rounded" />
                    </td>
                  ))}
                </tr>
              ))
            : jobs.map((job) => (
                <tr
                  key={job.key}
                  className="even:bg-surface hover:bg-accent-tint/60 transition-colors"
                >
                  <td className={`${TD} max-w-64`}>
                    <Link
                      to={jobPath(job.key)}
                      className="text-text hover:text-accent font-semibold no-underline"
                    >
                      {job.label || job.key}
                    </Link>
                    <div className="text-text-muted font-mono text-[0.74rem]">
                      {job.key}
                    </div>
                    <OffReasons job={job} />
                  </td>
                  <td className={TD}>
                    <Badge tone={healthTone(job.health)}>{healthText(job)}</Badge>
                  </td>
                  <td className={`${TD} max-w-52`}>{job.when || '—'}</td>
                  <td className={`${TD} whitespace-nowrap`}>
                    {when(job.next_run_local)}
                  </td>
                  <td className={TD}>
                    <LastCalled job={job} />
                  </td>
                  <td className={TD}>
                    <Numbers job={job} />
                  </td>
                  <td className={TD}>
                    <SevenDays job={job} />
                  </td>
                  <td className={`${TD} text-center`}>
                    <Link
                      to={jobPath(job.key)}
                      aria-label={`View ${job.label || job.key}`}
                      title="View"
                      className={ROW_ACTION}
                    >
                      <EyeIcon width={ROW_ACTION_ICON} height={ROW_ACTION_ICON} />
                    </Link>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  )
}
