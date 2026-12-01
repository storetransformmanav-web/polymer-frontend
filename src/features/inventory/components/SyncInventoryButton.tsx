import {
  AlertTriangleIcon,
  CheckCircleIcon,
  RefreshIcon,
  SpinnerIcon,
} from '../../../components/ui/icons.tsx'
import { useInventorySync } from '../hooks/useInventorySync.ts'

const count = (value: number) => value.toLocaleString('en-GB')

/**
 * "Sync inventory" in the top bar: **one click starts it**, with no panel (`dry_run=false`: saves
 * Shopify's stock in the CRM; nothing is ever changed in Shopify). The backend answers when it has
 * finished, so the button shows "Syncing…" meanwhile and then the result beside it — the backend's
 * own message (the hover text lists every count it reports, per store) — or the backend's reason
 * (409 when another sync is running). The stock list refreshes by itself.
 */
export function SyncInventoryButton() {
  const sync = useInventorySync()
  const names = sync.targets.map((target) => target.label)
  const outcome = sync.outcome
  const problem = outcome?.failure ?? null
  const details = (outcome?.results ?? []).map(
    (result) =>
      `${result.shop ?? 'Store'}: ${result.counts
        .map((entry) => `${entry.label} ${count(entry.value)}`)
        .join(', ')}`,
  )
  const done = outcome?.message || 'Inventory synced'

  return (
    <div className="relative flex min-w-0 items-center gap-2">
      {outcome && !sync.isSyncing && !problem && (
        <span
          role="status"
          title={[outcome.message, ...details].filter(Boolean).join('\n')}
          className="bg-accent-tint text-accent hidden max-w-80 items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold whitespace-nowrap md:inline-flex"
        >
          <CheckCircleIcon width={14} height={14} className="shrink-0" />
          <span className="truncate">{done}</span>
        </span>
      )}
      {problem && !sync.isSyncing && (
        <span
          role="alert"
          title={[problem, ...details].join('\n')}
          className="bg-danger-bg text-danger hidden max-w-72 items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold md:inline-flex"
        >
          <AlertTriangleIcon width={14} height={14} className="shrink-0" />
          <span className="truncate">{problem}</span>
        </span>
      )}

      <button
        type="button"
        onClick={() => sync.start(false)}
        title={names.length > 0 ? `Sync inventory with ${names.join(', ')}` : undefined}
        disabled={sync.isSyncing || !sync.ready}
        aria-label={sync.isSyncing ? 'Syncing inventory' : 'Sync inventory'}
        className="border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[0.82rem] font-semibold whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-60"
      >
        {sync.isSyncing ? (
          <SpinnerIcon width={16} height={16} className="animate-spin" />
        ) : (
          <RefreshIcon width={16} height={16} />
        )}
        <span className="hidden sm:inline" aria-hidden="true">
          {sync.isSyncing ? 'Syncing…' : 'Sync inventory'}
        </span>
      </button>
    </div>
  )
}
