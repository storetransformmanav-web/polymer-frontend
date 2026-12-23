import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Badge, type BadgeTone } from '../../../components/ui/Badge.tsx'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import {
  BUTTON_PLAIN,
  BUTTON_PRIMARY,
} from '../../../components/ui/csvImport/importFormat.ts'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { DownloadIcon, SpinnerIcon, UploadIcon } from '../../../components/ui/icons.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { HolidayImportRow } from '../../../lib/api/holidayImport.ts'
import { downloadBlob } from '../../../lib/download.ts'
import { holidayDate } from '../utils/format.ts'

const OUTLINE_BUTTON =
  'border-border-strong bg-bg text-text hover:border-accent focus-visible:outline-accent inline-flex h-9 cursor-pointer items-center gap-1.5 border px-3 text-[13px] font-semibold transition-colors focus-visible:outline-2 disabled:pointer-events-none disabled:opacity-50'

const ACTION_TONES: Record<string, BadgeTone> = {
  create: 'success',
  add: 'success',
  update: 'info',
  rename: 'info',
  unchanged: 'neutral',
  skip: 'neutral',
  error: 'danger',
}

const TH = 'px-3 py-2 text-left text-[0.7rem] font-bold whitespace-nowrap'
const TD = 'px-3 py-2 align-top text-[0.8rem]'

/**
 * **Export** and **Import** in the Holidays card, for users with Attendance: manage.
 * Export saves the server's file for the chosen year at once, with no question. Import checks the chosen
 * file (`dry_run=true`, nothing saved) and only its **Import** button saves it. Neither call is
 * retried.
 */
export function HolidayTransfer({
  year,
  onMessage,
  onError,
}: {
  year: number
  /** A success line to show in the card, or null to clear it. */
  onMessage: (message: string | null) => void
  /** Why the export failed, or null to clear it. */
  onError: (message: string | null) => void
}) {
  const [importing, setImporting] = useState(false)
  const download = useMutation({
    mutationFn: () => api.hr.exportHolidays(year),
    retry: false,
    onSuccess: (file) => downloadBlob(file.filename || `holidays_${year}.csv`, file.blob),
    onError: (error) => onError(toUserMessage(error)),
  })

  return (
    <>
      <button
        type="button"
        disabled={download.isPending}
        onClick={() => {
          onMessage(null)
          onError(null)
          download.mutate()
        }}
        className={OUTLINE_BUTTON}
      >
        {download.isPending ? (
          <SpinnerIcon width={14} height={14} className="animate-spin" />
        ) : (
          <DownloadIcon width={14} height={14} />
        )}
        {download.isPending ? 'Exporting…' : 'Export'}
      </button>
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          onMessage(null)
          onError(null)
          setImporting(true)
        }}
        className={OUTLINE_BUTTON}
      >
        <UploadIcon width={14} height={14} />
        Import
      </button>

      {importing &&
        createPortal(
          <ImportDialog
            onClose={() => setImporting(false)}
            onDone={(message) => {
              setImporting(false)
              onMessage(message)
            }}
          />,
          document.body,
        )}
    </>
  )
}

function ImportDialog({
  onClose,
  onDone,
}: {
  onClose: () => void
  onDone: (message: string) => void
}) {
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [overwrite, setOverwrite] = useState(false)
  const [notify, setNotify] = useState(true)
  // The check saves nothing, but it is a POST: asked once per choice, never on its own.
  const check = useMutation({
    mutationFn: (choice: { file: File; overwrite: boolean }) =>
      api.hr.importHolidays(choice.file, {
        dryRun: true,
        overwrite: choice.overwrite,
        notifyStaff: notify,
      }),
    retry: false,
  })
  const save = useMutation({
    mutationFn: (chosen: File) =>
      api.hr.importHolidays(chosen, { dryRun: false, overwrite, notifyStaff: notify }),
    retry: false,
    onSuccess: (answer) => {
      // The holidays, and what attendance shows for those days, are read again.
      void queryClient.invalidateQueries({ queryKey: ['hr-settings'] })
      void queryClient.invalidateQueries({ queryKey: ['attendance'] })
      onDone(answer.message || 'Holidays imported.')
    },
  })
  const busy = check.isPending || save.isPending
  const error = save.isError
    ? toUserMessage(save.error)
    : check.isError
      ? toUserMessage(check.error)
      : null

  function run(chosen: File, rename: boolean) {
    save.reset()
    check.mutate({ file: chosen, overwrite: rename })
  }

  return (
    <Dialog
      title="Import holidays"
      role="dialog"
      extraWide
      closeButton
      onClose={onClose}
      closeDisabled={busy}
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            disabled={busy}
            className={BUTTON_PLAIN}
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!file || !check.isSuccess || busy}
            onClick={() => file && save.mutate(file)}
            className={BUTTON_PRIMARY}
          >
            {save.isPending && (
              <SpinnerIcon width={14} height={14} className="animate-spin" />
            )}
            {save.isPending ? 'Importing…' : 'Import'}
          </button>
        </>
      }
    >
      <input
        type="file"
        accept=".csv,.xlsx,text/csv"
        aria-label="Choose a holidays file"
        disabled={busy}
        onChange={(event) => {
          const chosen = event.target.files?.[0] ?? null
          setFile(chosen)
          check.reset()
          save.reset()
          if (chosen) run(chosen, overwrite)
        }}
        className="border-border-strong file:bg-accent-tint file:text-text w-full cursor-pointer rounded-lg border border-dashed p-3 text-[0.85rem] file:mr-3 file:cursor-pointer file:rounded-md file:border-none file:px-3 file:py-1.5 file:font-semibold"
      />
      <CheckField
        label="Update names of existing holidays"
        checked={overwrite}
        onChange={(next) => {
          if (busy) return
          setOverwrite(next)
          if (file) run(file, next)
        }}
      />

      <CheckField
        label="Email all staff"
        checked={notify}
        onChange={(next) => !busy && setNotify(next)}
      />

      {check.isPending && (
        <p role="status" className="m-0 text-[0.85rem]">
          Checking the file…
        </p>
      )}
      {check.isSuccess && (
        <>
          <p className="m-0 text-[0.85rem]">
            {check.data.message ? `${check.data.message} ` : ''}Nothing has been saved
            yet.
          </p>
          <Rows items={check.data.items} />
        </>
      )}
      {error && <FormMessage tone="error">{error}</FormMessage>}
    </Dialog>
  )
}

function Rows({ items }: { items: HolidayImportRow[] }) {
  if (items.length === 0) {
    return <p className="text-text-muted m-0 text-[0.85rem]">No rows to show.</p>
  }
  return (
    <div className="border-border max-h-[18rem] overflow-auto rounded-lg border">
      <table className="w-full min-w-[34rem] border-collapse">
        <thead className="bg-table-head text-text border-border-strong sticky top-0 border-b">
          <tr>
            <th className={TH}>Date</th>
            <th className={TH}>Weekday</th>
            <th className={TH}>Name</th>
            <th className={TH}>Action</th>
            <th className={TH}>Message</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, index) => (
            <tr
              key={`${item.date}-${index}`}
              className="border-border border-b last:border-b-0"
            >
              <td className={`${TD} whitespace-nowrap`}>
                {item.date ? holidayDate(item.date) : '—'}
              </td>
              <td className={TD}>{item.weekday || '—'}</td>
              <td className={`${TD} text-text font-medium`}>{item.name || '—'}</td>
              <td className={TD}>
                {item.action ? (
                  <Badge tone={ACTION_TONES[item.action.toLowerCase()] ?? 'neutral'}>
                    {item.action}
                  </Badge>
                ) : (
                  '—'
                )}
              </td>
              <td className={`${TD} text-text-muted`}>{item.message || '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
