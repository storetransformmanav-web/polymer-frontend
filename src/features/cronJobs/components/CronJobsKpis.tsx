import { KpiCards, type Kpi } from '../../../components/ui/KpiCards.tsx'
import {
  AlertTriangleIcon,
  CheckCircleIcon,
  ClockIcon,
  XCircleIcon,
  XIcon,
} from '../../../components/ui/icons.tsx'
import type { CronHealth, CronJobList } from '../../../lib/api/cronJobs.ts'

interface CronJobsKpisProps {
  summary: CronJobList['summary'] | null
  /** The health the list is narrowed to (a pressed card), or null. */
  active: CronHealth | null
  onPick: (health: CronHealth) => void
}

/** The five figures of `summary`; each card is a filter button for the jobs of that health. */
export function CronJobsKpis({ summary, active, onPick }: CronJobsKpisProps) {
  const n = (value: number | null | undefined) =>
    summary && value !== null && value !== undefined ? value.toLocaleString('en-GB') : '—'
  const items: Kpi[] = [
    {
      label: 'Working',
      active: active === 'working',
      onClick: () => onPick('working'),
      value: n(summary?.working),
      icon: CheckCircleIcon,
      tone: 'good',
    },
    {
      label: 'Not called on time',
      active: active === 'late',
      onClick: () => onPick('late'),
      value: n(summary?.late),
      icon: ClockIcon,
      tone: 'warning',
    },
    {
      label: 'Last run failed',
      active: active === 'failing',
      onClick: () => onPick('failing'),
      value: n(summary?.failing),
      icon: AlertTriangleIcon,
      tone: 'danger',
    },
    {
      label: 'Switched off',
      active: active === 'switched_off',
      onClick: () => onPick('switched_off'),
      value: n(summary?.switched_off),
      icon: XCircleIcon,
    },
    {
      label: 'No run yet',
      active: active === 'never_run',
      onClick: () => onPick('never_run'),
      value: n(summary?.never_run),
      icon: XIcon,
    },
  ]
  return <KpiCards items={items} compact oneRowFromLg />
}
