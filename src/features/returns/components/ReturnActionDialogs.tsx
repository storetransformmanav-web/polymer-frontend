import { useState } from 'react'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { api } from '../../../lib/api/endpoints.ts'
import {
  DECLINE_REASONS,
  type DeclineReason,
  type ReturnRecord,
  type ReturnWriteResult,
} from '../../../lib/api/returns.ts'
import { successText, useReturnWrite } from '../hooks/useReturnWrite.ts'
import {
  buildLabelBody,
  disposeActions,
  disposeDefaults,
  labelProblem,
  type LabelDraft,
} from '../utils/drafts.ts'
import { DECLINE_REASON_LABELS, returnTitle, unrestockedUnits } from '../utils/format.ts'
import { DisposeTable } from './DisposeTable.tsx'
import { ActionDialog, INPUT, TextField } from './shared.tsx'

/** The buttons that open a window (restock and refund is a screen of its own). */
export type DialogAction =
  'approve' | 'decline' | 'label' | 'restock' | 'cancel' | 'close' | 'reopen'

interface DialogProps {
  record: ReturnRecord
  /** Re-reads the order behind the return (stock, timeline, payment status). */
  onChanged?: () => void
  /** Shopify did it: the words to show. */
  onDone: (message: string) => void
  onClose: () => void
}

/** The write, with the "close and say so" every window shares. */
function useDialogWrite({ onChanged, onDone, onClose }: DialogProps) {
  const write = useReturnWrite(onChanged)
  return {
    ...write,
    async send(call: () => Promise<ReturnWriteResult>, fallback: string) {
      const result = await write.run(call)
      if (!result) return
      onDone(successText(result, fallback))
      onClose()
    },
  }
}

const NOTIFY_LABEL = 'Send the customer Shopify’s email'

function ApproveDialog(props: DialogProps) {
  const write = useDialogWrite(props)
  const [notify, setNotify] = useState(true)
  return (
    <ActionDialog
      title={`Approve ${returnTitle(props.record)}?`}
      confirmLabel="Approve return"
      busyLabel="Approving…"
      busy={write.isRunning}
      blocked={write.outcomeUnknown}
      error={write.error}
      onClose={props.onClose}
      onConfirm={() =>
        void write.send(
          () => api.returns.approve(props.record.id, notify),
          'Return approved.',
        )
      }
    >
      <p className="m-0">
        The customer’s request is accepted and the return becomes <b>Open</b>. This is
        also changed in Shopify.
      </p>
      <CheckField label={NOTIFY_LABEL} checked={notify} onChange={setNotify} />
    </ActionDialog>
  )
}

function DeclineDialog(props: DialogProps) {
  const write = useDialogWrite(props)
  const [reason, setReason] = useState<DeclineReason | ''>('')
  const [note, setNote] = useState('')
  const [notify, setNotify] = useState(true)
  return (
    <ActionDialog
      title={`Decline ${returnTitle(props.record)}?`}
      confirmLabel="Decline return"
      busyLabel="Declining…"
      danger
      busy={write.isRunning}
      blocked={reason === '' || write.outcomeUnknown}
      error={write.error}
      onClose={props.onClose}
      onConfirm={() => {
        if (reason === '') return
        void write.send(
          () =>
            api.returns.decline(props.record.id, {
              reason,
              ...(note.trim() ? { note: note.trim() } : {}),
              notify_customer: notify,
            }),
          'Return declined.',
        )
      }}
    >
      <SelectField
        id="decline-reason"
        label="Reason"
        value={reason}
        options={[
          { value: '', label: 'Choose a reason' },
          ...DECLINE_REASONS.map((value) => ({
            value,
            label: DECLINE_REASON_LABELS[value],
          })),
        ]}
        onChange={(value) => setReason(value as DeclineReason | '')}
      />
      <label className="text-text flex flex-col gap-1 text-[0.74rem] font-semibold">
        Note (the customer sees it)
        <textarea
          value={note}
          maxLength={500}
          onChange={(event) => setNote(event.target.value)}
          className={`${INPUT} h-20 resize-y py-2`}
        />
      </label>
      <CheckField label={NOTIFY_LABEL} checked={notify} onChange={setNotify} />
    </ActionDialog>
  )
}

function LabelDialog(props: DialogProps) {
  const write = useDialogWrite(props)
  const [draft, setDraft] = useState<LabelDraft>({
    labelUrl: '',
    trackingNumber: '',
    trackingUrl: '',
    notify: true,
  })
  const [tried, setTried] = useState(false)
  const problem = labelProblem(draft)
  const change = (changes: Partial<LabelDraft>) => setDraft({ ...draft, ...changes })
  return (
    <ActionDialog
      title={`Add a return label to ${returnTitle(props.record)}`}
      confirmLabel="Add return label"
      busyLabel="Adding…"
      busy={write.isRunning}
      blocked={write.outcomeUnknown}
      error={write.error ?? (tried ? problem : null)}
      onClose={props.onClose}
      onConfirm={() => {
        setTried(true)
        if (problem) return
        void write.send(
          () => api.returns.addLabel(props.record.id, buildLabelBody(draft)),
          'Return label added.',
        )
      }}
    >
      <p className="m-0">Give a label link, a tracking number, or both.</p>
      <TextField
        label="Label file link (https)"
        inputMode="url"
        maxLength={2000}
        placeholder="https://…"
        value={draft.labelUrl}
        onChange={(labelUrl) => change({ labelUrl })}
      />
      <TextField
        label="Tracking number"
        maxLength={100}
        value={draft.trackingNumber}
        onChange={(trackingNumber) => change({ trackingNumber })}
      />
      <TextField
        label="Tracking link (https, optional)"
        inputMode="url"
        maxLength={2000}
        placeholder="https://…"
        value={draft.trackingUrl}
        onChange={(trackingUrl) => change({ trackingUrl })}
      />
      <CheckField
        label={NOTIFY_LABEL}
        checked={draft.notify}
        onChange={(notify) => change({ notify })}
      />
    </ActionDialog>
  )
}

function RestockDialog(props: DialogProps) {
  const write = useDialogWrite(props)
  const [drafts, setDrafts] = useState(() =>
    disposeDefaults(props.record.lines, 'restock'),
  )
  const chosen = disposeActions(drafts)
  return (
    <ActionDialog
      title={`Restock ${returnTitle(props.record)}`}
      confirmLabel="Restock"
      busyLabel="Restocking…"
      busy={write.isRunning}
      blocked={chosen.length === 0 || write.outcomeUnknown}
      error={write.error}
      onClose={props.onClose}
      onConfirm={() =>
        void write.send(
          () => api.returns.restock(props.record.id, chosen),
          'Saved in Shopify.',
        )
      }
    >
      {Object.keys(drafts).length === 0 ? (
        <p className="m-0">Every item on this return has already been restocked.</p>
      ) : (
        <>
          <p className="m-0">
            Say what happened to the goods. No money is refunded by this step.
          </p>
          <DisposeTable
            lines={props.record.lines}
            drafts={drafts}
            limitOf={unrestockedUnits}
            shop={props.record.shopKey}
            onChange={setDrafts}
          />
        </>
      )}
    </ActionDialog>
  )
}

const SIMPLE = {
  cancel: {
    title: 'Cancel',
    text: 'The return is stopped. This is only possible while nothing has been processed or refunded.',
    confirm: 'Yes, cancel return',
    busy: 'Cancelling…',
    done: 'Return canceled.',
    danger: true,
  },
  close: {
    title: 'Close',
    text: 'The return is marked as finished.',
    confirm: 'Yes, close return',
    busy: 'Closing…',
    done: 'Return closed.',
    danger: false,
  },
  reopen: {
    title: 'Reopen',
    text: 'The closed return is opened again.',
    confirm: 'Yes, reopen',
    busy: 'Reopening…',
    done: 'Return reopened.',
    danger: false,
  },
} as const

function SimpleDialog({
  action,
  ...props
}: DialogProps & { action: keyof typeof SIMPLE }) {
  const write = useDialogWrite(props)
  const words = SIMPLE[action]
  return (
    <ActionDialog
      title={`${words.title} ${returnTitle(props.record)}?`}
      confirmLabel={words.confirm}
      busyLabel={words.busy}
      danger={words.danger}
      busy={write.isRunning}
      blocked={write.outcomeUnknown}
      error={write.error}
      onClose={props.onClose}
      onConfirm={() =>
        void write.send(() => api.returns[action](props.record.id), words.done)
      }
    >
      <p className="m-0">{words.text} This is also changed in Shopify.</p>
    </ActionDialog>
  )
}

export function ReturnActionDialog({
  action,
  ...props
}: DialogProps & { action: DialogAction }) {
  switch (action) {
    case 'approve':
      return <ApproveDialog {...props} />
    case 'decline':
      return <DeclineDialog {...props} />
    case 'label':
      return <LabelDialog {...props} />
    case 'restock':
      return <RestockDialog {...props} />
    default:
      return <SimpleDialog action={action} {...props} />
  }
}
