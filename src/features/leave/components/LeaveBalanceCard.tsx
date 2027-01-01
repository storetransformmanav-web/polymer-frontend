import type { LeaveBalance } from '../../../lib/api/leave.ts'

const days = (value: number | null | undefined) =>
  value == null ? '—' : value.toLocaleString('en-GB', { maximumFractionDigits: 2 })

function Figure({
  label,
  value,
  danger,
}: {
  label: string
  value: string
  danger?: boolean
}) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-0.5">
      <dt className="text-text-muted text-[0.65rem] font-semibold tracking-wide uppercase">
        {label}
      </dt>
      <dd
        className={`m-0 text-[1.05rem] leading-tight font-bold ${
          danger ? 'text-danger' : 'text-text'
        }`}
      >
        {value}
      </dd>
    </div>
  )
}

/**
 * One leave type's balance: the yearly allowance (Total), what was taken (Used) and what is left
 * (Remaining), with a bar of the share used. Every figure and the colour are the backend's;
 * a type with no yearly limit says so and has no bar.
 */
function BalanceRow({ balance }: { balance: LeaveBalance }) {
  const limited = balance.daysPerYear !== null && balance.daysPerYear > 0
  const used = balance.taken ?? 0
  const share = limited
    ? Math.min(100, Math.round((used / balance.daysPerYear!) * 100))
    : 0
  const empty = balance.remaining !== null && balance.remaining <= 0
  const tint = balance.color || undefined
  return (
    <li className="border-border-strong flex flex-col gap-2.5 border p-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-2 text-[0.85rem] font-semibold">
          <span
            aria-hidden="true"
            className={`size-2.5 shrink-0 rounded-full ${tint ? '' : 'bg-accent'}`}
            style={tint ? { backgroundColor: tint } : undefined}
          />
          <span className="truncate" title={balance.name}>
            {balance.name}
          </span>
        </span>
        {balance.pending ? (
          <span className="text-warning shrink-0 text-[0.7rem] font-semibold">
            {days(balance.pending)} pending
          </span>
        ) : null}
      </div>
      {limited && (
        <div
          role="progressbar"
          aria-label={`${balance.name}: ${share}% used`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={share}
          className="bg-border h-1.5 overflow-hidden rounded-full"
        >
          <div
            className={`h-full rounded-full ${tint ? '' : 'bg-accent'}`}
            style={{ width: `${share}%`, ...(tint ? { backgroundColor: tint } : {}) }}
          />
        </div>
      )}
      <dl className="m-0 grid grid-cols-3 gap-2">
        <Figure label="Total" value={limited ? days(balance.daysPerYear) : 'No limit'} />
        <Figure label="Used" value={days(balance.taken)} />
        <Figure label="Remaining" value={days(balance.remaining)} danger={empty} />
      </dl>
      {balance.allowanceNote ? (
        <p className="text-text-muted m-0 text-[0.7rem] leading-snug">
          {balance.allowanceNote}
        </p>
      ) : null}
    </li>
  )
}

/** The leave balance panel at the right of the My leave table. */
export function LeaveBalanceCard({
  balances,
  year,
  isPending,
}: {
  balances: LeaveBalance[]
  year: number
  isPending: boolean
}) {
  return (
    <aside
      aria-label="Leave balance"
      className="border-border bg-bg flex flex-col overflow-hidden rounded-2xl border lg:min-h-0 lg:w-80 lg:shrink-0"
    >
      <div className="border-border bg-table-head/50 flex items-center justify-between border-b px-4 py-3">
        <h2 className="m-0 text-[0.95rem] font-semibold">Leave balance</h2>
        <span className="text-text-muted text-[0.75rem]">{year}</span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-3">
        {isPending ? (
          <div aria-busy="true" className="flex flex-col gap-3">
            {[0, 1, 2].map((n) => (
              <div key={n} className="bg-border/50 h-24 animate-pulse" />
            ))}
          </div>
        ) : balances.length === 0 ? (
          <p className="text-text-muted m-0 px-2 py-8 text-center text-[0.85rem]">
            No leave balances to show.
          </p>
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0">
            {balances.map((balance) => (
              <BalanceRow key={balance.code || balance.name} balance={balance} />
            ))}
          </ul>
        )}
      </div>
    </aside>
  )
}
