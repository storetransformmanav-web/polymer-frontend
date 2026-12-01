import { Highlight } from '../../../components/ui/Highlight.tsx'
import type { ReturnRecord } from '../../../lib/api/returns.ts'
import {
  createdBy,
  humanize,
  money,
  returnTitle,
  shortDay,
  statusPillTone,
} from '../utils/format.ts'
import { Pill } from './shared.tsx'

const TH =
  'bg-accent-tint text-text-muted sticky top-0 z-[1] px-3 py-2.5 text-left text-[0.72rem] font-semibold tracking-[0.06em] whitespace-nowrap uppercase'
const TD = 'px-3 py-3 align-top text-[0.86rem]'

const itemsText = (record: ReturnRecord) => {
  const units = `${record.totalQuantity} unit${record.totalQuantity === 1 ? '' : 's'}`
  return record.lineCount && record.lineCount > 1
    ? `${units} · ${record.lineCount} products`
    : units
}

/** Nothing to say about stock for a request, or a return that ended with nothing restocked. */
const NO_STOCK = ['REQUESTED', 'DECLINED', 'CANCELED']

const restockedText = (record: ReturnRecord) =>
  record.restockedQuantity === null ||
  (record.restockedQuantity === 0 && NO_STOCK.includes(record.status))
    ? '—'
    : `${record.restockedQuantity} of ${record.totalQuantity}`

const refundedText = (record: ReturnRecord) =>
  record.refundedTotal === null ? '—' : money(record.refundedTotal, record.currency)

const createdText = (record: ReturnRecord) =>
  [shortDay(record.createdAt), createdBy(record)].filter(Boolean).join(' · ') || '—'

/** The returns: a table from `lg` (the whole row opens the return), cards below. */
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
  // The name is the keyboard's way in; its click must not also reach the row.
  const open = (record: ReturnRecord) => (
    <button
      type="button"
      onClick={(event) => {
        event.stopPropagation()
        onOpen(record)
      }}
      className="text-text hover:text-accent cursor-pointer border-none bg-transparent p-0 font-mono text-[0.84rem] whitespace-nowrap hover:underline"
    >
      <Highlight text={returnTitle(record)} />
    </button>
  )
  const status = (record: ReturnRecord) => (
    <Pill tone={statusPillTone(record.status)}>{humanize(record.status)}</Pill>
  )
  return (
    <div
      className={`relative min-h-0 flex-1 overflow-auto transition-opacity ${stale ? 'opacity-60' : ''}`}
    >
      <table className="hidden w-full min-w-[860px] border-collapse lg:table">
        <thead>
          <tr>
            <th className={TH}>Return</th>
            <th className={TH}>Customer</th>
            <th className={TH}>Items</th>
            <th className={TH}>Status</th>
            <th className={TH}>Restocked</th>
            <th className={`${TH} text-right`}>Refunded</th>
            <th className={TH}>Created</th>
          </tr>
        </thead>
        <tbody>
          {items.map((record) => (
            <tr
              key={record.id}
              onClick={() => onOpen(record)}
              className="border-border hover:bg-accent-tint/60 cursor-pointer border-t"
            >
              <td className={TD}>{open(record)}</td>
              <td className={TD}>
                {record.customerName ? <Highlight text={record.customerName} /> : '—'}
              </td>
              <td className={TD}>{itemsText(record)}</td>
              <td className={TD}>{status(record)}</td>
              <td className={TD}>{restockedText(record)}</td>
              <td className={`${TD} text-right tabular-nums`}>{refundedText(record)}</td>
              <td className={TD}>{createdText(record)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="m-0 grid list-none gap-3 p-3 sm:grid-cols-2 lg:hidden">
        {items.map((record) => (
          <li
            key={record.id}
            className="border-border flex flex-col gap-1.5 rounded-[10px] border p-3 text-[0.82rem]"
          >
            <div className="flex items-center justify-between gap-2">
              {open(record)}
              {status(record)}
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
