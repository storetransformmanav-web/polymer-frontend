import { useAccess } from '../../../hooks/useAccess.ts'
import type { ReturnRecord } from '../../../lib/api/returns.ts'
import { safeUrl } from '../../../lib/safeUrl.ts'
import {
  createdBy,
  humanize,
  money,
  refundState,
  restockState,
  returnTitle,
  shortDay,
  statusPillTone,
  when,
} from '../utils/format.ts'
import type { DialogAction } from './ReturnActionDialogs.tsx'
import {
  CARD,
  CARD_BODY,
  CARD_HEAD,
  ItemName,
  Pill,
  PRIMARY,
  ROW,
  ScrollTable,
  SECONDARY,
  TD,
  TH,
} from './shared.tsx'

export type ReturnAction = DialogAction | 'process'

/** Every button there is, in the order they are drawn; `primary` is the solid one. */
const BUTTONS: { action: ReturnAction; label: string; primary?: boolean }[] = [
  { action: 'decline', label: 'Decline' },
  { action: 'approve', label: 'Approve', primary: true },
  { action: 'label', label: 'Add return label' },
  { action: 'restock', label: 'Restock' },
  { action: 'cancel', label: 'Cancel return' },
  { action: 'close', label: 'Close return' },
  { action: 'reopen', label: 'Reopen' },
  { action: 'process', label: 'Restock and refund', primary: true },
]

function ExternalLink({ url, children }: { url: string | null; children: string }) {
  const safe = safeUrl(url)
  if (!safe) return <span>{children}</span>
  return (
    <a
      href={safe}
      target="_blank"
      rel="noopener noreferrer"
      className="text-accent font-semibold hover:underline"
    >
      {children}
    </a>
  )
}

/**
 * One return: its name and status, **exactly the buttons Shopify allows now** (`actions` — never
 * worked out from the status), its lines, labels and refunds. Buttons the signed-in person may
 * not use are left out (returns manage; restock-and-refund needs refunds manage).
 */
export function ReturnCard({
  record,
  onAction,
}: {
  record: ReturnRecord
  onAction: (action: ReturnAction) => void
}) {
  const canManage = useAccess('returns').canManage
  const canRefund = useAccess('refunds').canManage
  const allowed = BUTTONS.filter(
    ({ action }) =>
      record.actions.includes(action) && (action === 'process' ? canRefund : canManage),
  )
  const by = createdBy(record, 'Polymer CRM')
  const created = [
    record.createdAt ? `Created ${shortDay(record.createdAt)}` : by ? 'Created' : '',
    by ? `by ${by}` : '',
  ]
    .filter(Boolean)
    .join(' ')
  const title = returnTitle(record)
  const percents = [
    ...new Set(
      record.lines.flatMap((line) =>
        line.restockingFeePercent === null ? [] : [line.restockingFeePercent],
      ),
    ),
  ]

  return (
    <section aria-label={`Return ${title}`} className={CARD}>
      <div className={CARD_HEAD}>
        <h3 className="m-0 font-mono text-[0.92rem] font-bold">{title}</h3>
        <Pill tone={statusPillTone(record.status)}>{humanize(record.status)}</Pill>
        {created && <span className="text-text-muted text-[0.82rem]">{created}</span>}
        {allowed.length > 0 && (
          <div className="ml-auto flex flex-wrap justify-end gap-2">
            {allowed.map((button) => (
              <button
                key={button.action}
                type="button"
                onClick={() => onAction(button.action)}
                className={button.primary ? PRIMARY : SECONDARY}
              >
                {button.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={CARD_BODY}>
        {record.lines.length > 0 ? (
          <ScrollTable>
            <thead>
              <tr>
                <th className={TH}>Item</th>
                <th className={`${TH} text-right`}>Qty</th>
                <th className={TH}>Reason</th>
                <th className={TH}>Restock</th>
                <th className={TH}>Refund</th>
              </tr>
            </thead>
            <tbody>
              {record.lines.map((line) => {
                const restock = restockState(line)
                const refund = refundState(line)
                return (
                  <tr key={line.id} className={ROW}>
                    <td className={TD}>
                      <ItemName
                        title={line.title}
                        variant={line.variantTitle}
                        sku={line.sku}
                      />
                    </td>
                    <td className={`${TD} text-right tabular-nums`}>{line.quantity}</td>
                    <td className={TD}>
                      {line.reason ? humanize(line.reason) : '—'}
                      {line.note && (
                        <span className="text-text-muted block text-[0.78rem]">
                          {line.note}
                        </span>
                      )}
                    </td>
                    <td className={TD}>
                      <Pill tone={restock.tone}>{restock.label}</Pill>
                    </td>
                    <td className={TD}>
                      <Pill tone={refund.tone}>
                        {line.amount !== null
                          ? `${refund.label} · ${money(line.amount, record.currency)}`
                          : refund.label}
                      </Pill>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </ScrollTable>
        ) : (
          <p className="text-text-muted m-0 text-[0.84rem]">No items are listed.</p>
        )}

        {/* One line, as designed. A fee the answer doesn't give is a dash, never a zero. */}
        <p className="text-text-muted m-0 text-[0.82rem] break-words">
          Return label:{' '}
          {record.labels.length === 0
            ? 'none yet'
            : record.labels.map((label, index) => (
                <span key={index}>
                  {index > 0 && ', '}
                  {label.labelUrl && (
                    <ExternalLink url={label.labelUrl}>Open label</ExternalLink>
                  )}
                  {label.labelUrl && label.trackingNumber && ' '}
                  {label.trackingNumber && (
                    <ExternalLink url={label.trackingUrl}>
                      {label.trackingNumber}
                    </ExternalLink>
                  )}
                  {label.carrier && ` (${label.carrier})`}
                </span>
              ))}
          {' · '}Return shipping fee:{' '}
          {record.returnShippingFee === null
            ? '—'
            : money(record.returnShippingFee, record.currency)}
          {' · '}Restocking fee:{' '}
          {percents.length === 0 ? '—' : percents.map((value) => `${value}%`).join(', ')}
        </p>
        {(record.refunds.length > 0 || record.declineReason || record.note) && (
          <div className="text-text-muted flex flex-col gap-1 text-[0.82rem]">
            {record.refunds.map((refund, index) => (
              <p key={index} className="text-text m-0 font-semibold">
                Refunded {money(refund.total, record.currency)}
                {refund.createdAt && (
                  <span className="text-text-muted font-normal">
                    {' '}
                    on {when(refund.createdAt)}
                  </span>
                )}
              </p>
            ))}
            {record.declineReason && (
              <p className="m-0">Declined: {humanize(record.declineReason)}</p>
            )}
            {record.note && (
              <p className="m-0 whitespace-pre-line">Note: {record.note}</p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
