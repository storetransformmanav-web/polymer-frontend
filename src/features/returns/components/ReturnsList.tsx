import { Badge } from '../../../components/ui/Badge.tsx'
import { Highlight } from '../../../components/ui/Highlight.tsx'
import {
  ROW_ACTION,
  ROW_ACTION_ICON,
  ROW_ACTIONS,
} from '../../../components/ui/rowActions.ts'
import { EyeIcon } from '../../../components/ui/icons.tsx'
import type { ReturnRecord } from '../../../lib/api/returns.ts'
import {
  createdBy,
  humanize,
  money,
  returnTitle,
  statusTone,
  when,
} from '../utils/format.ts'

const TH =
  'bg-table-head text-text border-border-strong sticky top-0 z-[1] border-b px-3 py-3 text-left text-[0.7rem] font-bold tracking-wide uppercase'
const TD = 'px-3 py-2.5 text-[0.85rem] align-middle'

const itemsText = (record: ReturnRecord) => {
  const units = `${record.totalQuantity} unit${record.totalQuantity === 1 ? '' : 's'}`
  return record.lineCount && record.lineCount > 1
    ? `${units} · ${record.lineCount} products`
    : units
}

const restockedText = (record: ReturnRecord) =>
  record.restockedQuantity === null
    ? '—'
    : `${record.restockedQuantity} of ${record.totalQuantity}`

const refundedText = (record: ReturnRecord) =>
  record.refundedTotal === null ? '—' : money(record.refundedTotal, record.currency)

const createdText = (record: ReturnRecord) =>
  [when(record.createdAt), createdBy(record)].filter(Boolean).join(' · ') || '—'

/** The returns: a table from `lg`, cards below. */
export function ReturnsList({
  items,
  stale,
  onOpen,
}: {
  items: ReturnRecord[]
  /** The previous results, shown while the new ones load. */
  stale: boolean
  onOpen: (record: ReturnRecord) => void
}) {
  const open = (record: ReturnRecord) => (
    <button
      type="button"
      onClick={() => onOpen(record)}
      className="text-accent cursor-pointer border-none bg-transparent p-0 font-mono text-[0.82rem] font-bold hover:underline"
    >
      <Highlight text={returnTitle(record)} />
    </button>
  )
  return (
    <div
      className={`relative min-h-0 flex-1 overflow-auto transition-opacity ${stale ? 'opacity-60' : ''}`}
    >
      <table className="hidden w-full min-w-[900px] border-collapse lg:table">
        <thead>
          <tr>
            <th className={TH}>Return</th>
            <th className={TH}>Customer</th>
            <th className={TH}>Items</th>
            <th className={`${TH} text-center`}>Status</th>
            <th className={TH}>Restocked</th>
            <th className={`${TH} text-right`}>Refunded</th>
            <th className={TH}>Created</th>
            <th className={`${TH} text-center`}>Action</th>
          </tr>
        </thead>
        <tbody>
          {items.map((record) => (
            <tr
              key={record.id}
              className="border-border hover:bg-accent-tint/60 border-b"
            >
              <td className={TD}>{open(record)}</td>
              <td className={TD}>
                {record.customerName ? <Highlight text={record.customerName} /> : '—'}
              </td>
              <td className={TD}>{itemsText(record)}</td>
              <td className={`${TD} text-center`}>
                <Badge tone={statusTone(record.status)} className="w-28">
                  {humanize(record.status)}
                </Badge>
              </td>
              <td className={TD}>{restockedText(record)}</td>
              <td className={`${TD} text-right tabular-nums`}>{refundedText(record)}</td>
              <td className={`${TD} text-text-muted`}>{createdText(record)}</td>
              <td className={TD}>
                <div className={ROW_ACTIONS}>
                  <button
                    type="button"
                    aria-label={`View return ${returnTitle(record)}`}
                    title="View"
                    onClick={() => onOpen(record)}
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

      <ul className="m-0 grid list-none gap-3 p-3 sm:grid-cols-2 lg:hidden">
        {items.map((record) => (
          <li
            key={record.id}
            className="border-border-strong flex flex-col gap-1.5 border p-3 text-[0.82rem]"
          >
            <div className="flex items-center justify-between gap-2">
              {open(record)}
              <Badge tone={statusTone(record.status)}>{humanize(record.status)}</Badge>
            </div>
            <p className="m-0 font-semibold">{record.customerName ?? '—'}</p>
            <p className="m-0">
              {itemsText(record)} · Restocked {restockedText(record)} · Refunded{' '}
              {refundedText(record)}
            </p>
            <p className="text-text-muted m-0">{createdText(record)}</p>
          </li>
        ))}
      </ul>
    </div>
  )
}
