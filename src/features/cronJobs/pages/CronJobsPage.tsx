import { useCallback, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { InAppBar, TITLE_SLOT_ID } from '../../../components/ui/AppBarSlot.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { ClockIcon } from '../../../components/ui/icons.tsx'
import { OpenTabsBar } from '../../../components/ui/OpenTabsBar.tsx'
import type { CronHealth } from '../../../lib/api/cronJobs.ts'
import { CronJobDetailsView } from '../components/CronJobDetailsView.tsx'
import { CronJobsKpis } from '../components/CronJobsKpis.tsx'
import { PaginationFooter } from '../../../components/ui/PaginationFooter.tsx'
import { CronJobsList } from '../components/CronJobsList.tsx'
import { useCronJobs } from '../hooks/useCronJobs.ts'
import { jobPath, LIST_PATH } from '../utils/format.ts'

const MAX_TABS = 10
const PASSWORD_MESSAGE =
  'Scheduled jobs are refused: the cron password is not set on the server.'
// From `lg` the page fills the window (`fillHeight`): the table scrolls in its own box and an opened
// job's page scrolls inside this one.
const SCROLL_VIEW = 'relative flex flex-col lg:min-h-0 lg:flex-1 lg:overflow-y-auto'

interface JobTab {
  key: string
  label: string
}

const decode = (value: string) => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/**
 * Cron → Cron jobs: every scheduled job from `GET /cron-jobs` — five figures from the answer's
 * `summary`, a red banner when the server's cron password is not set, and one row per job with its
 * health, schedule, next and last call, the last run's numbers and the last 7 days. A job opens **in
 * this same page, as a tab of its own** (`/cron-jobs/<key>`, `GET /cron-jobs/{key}`), like a product's
 * page; the list stays mounted behind, so Back finds it as it was.
 */
export function CronJobsPage() {
  const cron = useCronJobs()
  const navigate = useNavigate()
  const { '*': splat } = useParams()
  const activeKey = splat ? (splat.split('/').filter(Boolean)[0] ?? null) : null
  const key = activeKey ? decode(activeKey) : null

  // A figure card pressed = only the jobs of that health (the API has no such filter; the list is small).
  const [health, setHealth] = useState<CronHealth | null>(null)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [tabs, setTabs] = useState<JobTab[]>([])
  // A tab opens when the address *arrives* at a job, not whenever its tab is missing: closing a tab
  // removes it a moment before the address leaves it, and that gap must not open it again.
  const [lastKey, setLastKey] = useState<string | null>(null)
  if (key !== lastKey) {
    setLastKey(key)
    if (key && !tabs.some((tab) => tab.key === key)) {
      const label = cron.jobs.find((job) => job.key === key)?.label || key
      setTabs((current) => [...current, { key, label }].slice(-MAX_TABS))
    }
  }

  const rename = useCallback(
    (jobKey: string, label: string) =>
      setTabs((current) =>
        current.some((tab) => tab.key === jobKey && tab.label !== label)
          ? current.map((tab) => (tab.key === jobKey ? { ...tab, label } : tab))
          : current,
      ),
    [],
  )

  function closeTab(jobKey: string) {
    const index = tabs.findIndex((tab) => tab.key === jobKey)
    const neighbour = tabs[index + 1] ?? tabs[index - 1]
    setTabs((current) => current.filter((tab) => tab.key !== jobKey))
    if (jobKey === key) navigate(neighbour ? jobPath(neighbour.key) : LIST_PATH)
  }

  const shownJobs = health ? cron.jobs.filter((job) => job.health === health) : cron.jobs
  const totalPages = Math.max(1, Math.ceil(shownJobs.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const pageJobs = shownJobs.slice((safePage - 1) * pageSize, safePage * pageSize)
  const preview = key ? (cron.jobs.find((job) => job.key === key) ?? null) : null

  return (
    <div className="flex flex-col gap-4 lg:min-h-0 lg:flex-1">
      <HeaderRefresh visible={!key} refreshing={cron.isFetching} onRefresh={cron.retry} />

      {/* The cron-password warning lives in the top bar (right after the page's name). */}
      {!key && cron.data?.cron_password_set === false && (
        <InAppBar slotId={TITLE_SLOT_ID}>
          <p
            role="alert"
            title={PASSWORD_MESSAGE}
            className="bg-danger-bg text-danger border-danger/40 m-0 min-w-0 truncate rounded-lg border px-3 py-1.5 text-[0.78rem] font-semibold"
          >
            {PASSWORD_MESSAGE}
          </p>
        </InAppBar>
      )}

      {/* The figures belong to the list (it stays mounted, hidden, behind a job). */}
      <div className={key ? 'hidden' : 'flex flex-col gap-4'}>
        <CronJobsKpis
          summary={cron.data?.summary ?? null}
          active={health}
          onPick={(next) => {
            setHealth(next === health ? null : next)
            setPage(1)
          }}
        />
      </div>

      <OpenTabsBar
        tabs={tabs.map((tab) => ({ id: tab.key, label: tab.label, title: tab.label }))}
        activeId={key}
        navLabel="Open cron jobs"
        listLabel="All Cron Jobs"
        kind="Cron job"
        historyLabel="Opened cron jobs"
        icon={ClockIcon}
        onShowList={() => navigate(LIST_PATH)}
        onSelect={(jobKey) => navigate(jobPath(jobKey))}
        onClose={closeTab}
        onClear={() => {
          setTabs([])
          if (key) navigate(LIST_PATH)
        }}
      />

      {key && (
        <div className={SCROLL_VIEW}>
          <CronJobDetailsView
            key={key}
            jobKey={key}
            preview={preview}
            onBack={() => navigate(LIST_PATH)}
            onLoaded={rename}
          />
        </div>
      )}

      <section
        aria-label="Cron jobs"
        className={
          key
            ? 'hidden'
            : 'border-border bg-bg relative flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:flex-1'
        }
      >
        <CronJobsList
          jobs={pageJobs}
          filtered={health !== null}
          isPending={cron.isPending}
          error={cron.error}
          onRetry={cron.retry}
        />
        {!cron.isPending && !cron.error && shownJobs.length > 0 && (
          <PaginationFooter
            page={safePage}
            pageSize={pageSize}
            total={shownJobs.length}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size)
              setPage(1)
            }}
          />
        )}
      </section>
    </div>
  )
}
