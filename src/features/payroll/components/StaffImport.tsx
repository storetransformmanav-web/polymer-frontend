import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type DragEvent } from 'react'
import { InAppBar } from '../../../components/ui/AppBarSlot.tsx'
import { Badge, type BadgeTone } from '../../../components/ui/Badge.tsx'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import {
  BUTTON_PLAIN,
  BUTTON_PRIMARY,
  countLabel,
  formatBytes,
  formatNumber,
} from '../../../components/ui/csvImport/importFormat.ts'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { PaperclipIcon, SpinnerIcon, UploadIcon } from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { useImportStores } from '../../../hooks/useImportStores.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  StaffExistingMode,
  StaffImportAnswer,
  StaffImportReport,
} from '../../../lib/api/staffImport.ts'
import { downloadBlob } from '../../../lib/download.ts'
import {
  buildSampleStaffCsv,
  checkStaffFile,
  EXISTING_MODES,
  SAMPLE_STAFF_FILENAME,
} from '../utils/staffImport.ts'

const ACTION_TONES: Record<string, BadgeTone> = {
  create: 'success',
  update: 'info',
  unchanged: 'neutral',
  skip: 'neutral',
  error: 'danger',
}

const TH = 'px-3 py-2 text-left text-[0.7rem] font-bold whitespace-nowrap'
const TD = 'px-3 py-2 align-top text-[0.8rem]'
const FIGURES: { key: keyof StaffImportReport; label: string }[] = [
  { key: 'file_rows', label: 'Rows in file' },
  { key: 'created', label: 'Created' },
  { key: 'updated', label: 'Updated' },
  { key: 'unchanged', label: 'Unchanged' },
  { key: 'skipped', label: 'Skipped' },
  { key: 'errors', label: 'Errors' },
  { key: 'welcome_emails', label: 'Welcome emails' },
]

interface StaffImportProps {
  /** False while an employee's page is open. */
  visible?: boolean
}

/**
 * **Import** in the top bar of the Payroll page (`InAppBar`): a staff CSV (`POST
 * /hr/import/employees`). Three screens in one window — choose the file and how existing people
 * are handled, **Check file** (`dry_run=true`: nothing is saved, every row says what would
 * happen), then **Import** (`dry_run=false`) and its result. Both calls are never retried. Every
 * word and figure is the backend's.
 */
export function StaffImport({ visible = true }: StaffImportProps) {
  const queryClient = useQueryClient()
  const { shopOptions } = useImportStores()
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [file, setFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [existing, setExisting] = useState<StaffExistingMode>('fill_empty')
  const [store, setStore] = useState('')
  const [sendWelcome, setSendWelcome] = useState(true)
  const [checked, setChecked] = useState<StaffImportAnswer | null>(null)
  const [result, setResult] = useState<StaffImportAnswer | null>(null)

  const send = useMutation({
    mutationFn: (dryRun: boolean) =>
      api.hr.importEmployees(file as File, { dryRun, existing, store, sendWelcome }),
  })
  const busy = send.isPending
  const error = send.isError ? toUserMessage(send.error) : null

  function reset() {
    setFile(null)
    setFileError(null)
    setChecked(null)
    setResult(null)
    send.reset()
  }

  function close() {
    if (busy) return
    setOpen(false)
    reset()
  }

  function take(files: FileList | File[] | null) {
    const first = files?.[0]
    if (!first || busy) return
    const problem = checkStaffFile(first)
    send.reset()
    setChecked(null)
    setFileError(problem)
    setFile(problem ? null : first)
  }

  function onDrop(event: DragEvent) {
    event.preventDefault()
    setDragging(false)
    take(event.dataTransfer.files)
  }

  async function check() {
    if (!file) return
    const answer = await send.mutateAsync(true).catch(() => null)
    if (answer) setChecked(answer)
  }

  async function runImport() {
    const answer = await send.mutateAsync(false).catch(() => null)
    if (!answer) return
    setResult(answer)
    // New people and their pay details: every list that shows staff is read again.
    void queryClient.invalidateQueries({ queryKey: ['payroll'] })
    void queryClient.invalidateQueries({ queryKey: ['users'] })
    void queryClient.invalidateQueries({ queryKey: ['attendance'] })
  }

  const step = result ? 'done' : checked ? 'review' : 'pick'
  const report = (result ?? checked)?.report ?? null

  return (
    <>
      <InAppBar>
        {visible && (
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setOpen(true)}
            className="border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[0.85rem] font-semibold transition-colors"
          >
            <UploadIcon width={16} height={16} />
            Import
          </button>
        )}
      </InAppBar>

      {open && (
        <Dialog
          title="Import employees"
          role="dialog"
          extraWide
          closeButton
          onClose={close}
          closeDisabled={busy}
          footer={
            step === 'pick' ? (
              <>
                <button
                  type="button"
                  onClick={close}
                  disabled={busy}
                  className={BUTTON_PLAIN}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => void check()}
                  disabled={!file || busy}
                  className={BUTTON_PRIMARY}
                >
                  {busy && (
                    <SpinnerIcon width={14} height={14} className="animate-spin" />
                  )}
                  {busy ? 'Checking the file…' : 'Check file'}
                </button>
              </>
            ) : step === 'review' ? (
              <>
                <button
                  type="button"
                  onClick={reset}
                  disabled={busy}
                  className={BUTTON_PLAIN}
                >
                  Choose another file
                </button>
                <button
                  type="button"
                  data-autofocus
                  onClick={() => void runImport()}
                  disabled={busy}
                  className={BUTTON_PRIMARY}
                >
                  {busy && (
                    <SpinnerIcon width={14} height={14} className="animate-spin" />
                  )}
                  {busy ? 'Importing…' : 'Import employees'}
                </button>
              </>
            ) : (
              <button
                type="button"
                data-autofocus
                onClick={close}
                className={BUTTON_PRIMARY}
              >
                Close
              </button>
            )
          }
        >
          {step === 'pick' && (
            <>
              <div className="flex flex-col gap-1">
                <h3 className="text-text text-[1rem] font-semibold">
                  Bulk import via CSV
                </h3>
                <p className="text-[0.85rem]">
                  One row per employee; FirstName and Email are required. Nothing is saved
                  until you have checked the file and chosen Import.{' '}
                  <button
                    type="button"
                    onClick={() =>
                      downloadBlob(
                        SAMPLE_STAFF_FILENAME,
                        new Blob([buildSampleStaffCsv()], {
                          type: 'text/csv;charset=utf-8',
                        }),
                      )
                    }
                    className="text-accent hover:text-accent-hover cursor-pointer border-none bg-transparent p-0 font-medium underline"
                  >
                    Download sample CSV
                  </button>
                </p>
              </div>

              <input
                ref={input}
                type="file"
                accept=".csv,text/csv"
                aria-label="Choose a CSV file"
                className="sr-only"
                disabled={busy}
                onChange={(event) => {
                  take(event.target.files)
                  event.target.value = ''
                }}
              />

              {file ? (
                <div className="border-border flex items-stretch overflow-hidden rounded-xl border">
                  <div className="bg-surface text-text border-border flex w-16 shrink-0 items-center justify-center border-r">
                    <PaperclipIcon width={20} height={20} />
                  </div>
                  <div className="flex min-w-0 flex-1 flex-col justify-center gap-0.5 px-4 py-4">
                    <p
                      className="text-text truncate text-[0.88rem] font-medium"
                      title={file.name}
                    >
                      {file.name}
                    </p>
                    <p className="text-[0.78rem]">{formatBytes(file.size)}</p>
                  </div>
                  <div className="flex items-center pr-3">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => input.current?.click()}
                      className="bg-surface text-text hover:bg-accent-tint inline-flex h-9 cursor-pointer items-center rounded-lg border-none px-3.5 text-[0.82rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
                    >
                      Replace file
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onDragOver={(event) => {
                    event.preventDefault()
                    if (!busy) setDragging(true)
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={onDrop}
                  className={`flex flex-col items-center gap-2 rounded-xl border border-dashed px-4 py-7 text-center transition-colors ${
                    dragging
                      ? 'border-accent bg-accent-tint/60'
                      : 'border-border-strong bg-surface/30'
                  }`}
                >
                  <button
                    type="button"
                    data-autofocus
                    onClick={() => input.current?.click()}
                    className="border-border bg-bg text-text hover:border-accent inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3.5 text-[0.85rem] font-semibold transition-colors"
                  >
                    <PaperclipIcon width={16} height={16} />
                    Add file
                  </button>
                  <p className="text-[0.8rem]">or drop a CSV file here</p>
                  <p className="text-[0.74rem]">
                    FirstName, LastName, Email, Phone, Role, Position — up to 25 MB.
                  </p>
                </div>
              )}

              {fileError && <FormMessage tone="error">{fileError}</FormMessage>}

              <SelectField
                id="staff-import-existing"
                label="People already in the CRM (same email)"
                value={existing}
                options={EXISTING_MODES.map((mode) => ({
                  value: mode.value,
                  label: mode.label,
                }))}
                onChange={(value) => setExisting(value as StaffExistingMode)}
                disabled={busy}
              />
              <p className="text-text-muted -mt-2 text-[0.76rem]">
                {EXISTING_MODES.find((mode) => mode.value === existing)?.hint}
              </p>

              <SelectField
                id="staff-import-store"
                label="Store for new office, driver and warehouse users"
                value={store}
                options={[
                  { value: '', label: 'Not chosen — the backend decides' },
                  ...shopOptions,
                ]}
                onChange={setStore}
                disabled={busy}
              />

              <CheckField
                label="Send the welcome email to new employees."
                hint="Sent when the import is saved, not when the file is checked."
                checked={sendWelcome}
                onChange={setSendWelcome}
              />

              {error && <FormMessage tone="error">{error}</FormMessage>}
            </>
          )}

          {step !== 'pick' && report && (
            <>
              <FormMessage tone={step === 'done' ? 'success' : 'info'}>
                {(result ?? checked)?.message ||
                  (step === 'done' ? 'Employees imported.' : 'Staff file checked.')}
              </FormMessage>
              {step === 'review' && (
                <p className="text-[0.82rem]">
                  Nothing has been saved yet. Check the rows below, then choose Import
                  employees.
                </p>
              )}
              <ReportView report={report} />
              {error && <FormMessage tone="error">{error}</FormMessage>}
            </>
          )}
        </Dialog>
      )}
    </>
  )
}

function ReportView({ report }: { report: StaffImportReport }) {
  return (
    <div className="flex flex-col gap-3">
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {FIGURES.map(({ key, label }) => (
          <div
            key={key}
            className="border-border bg-surface/40 flex flex-col rounded-lg border px-3 py-2"
          >
            <dt className="text-text-muted text-[0.7rem]">{label}</dt>
            <dd className="text-text text-[1.05rem] font-semibold">
              {formatNumber(report[key] as number)}
            </dd>
          </div>
        ))}
      </dl>

      {report.note && <p className="text-[0.82rem]">{report.note}</p>}

      {report.skipped_people.length > 0 && (
        <NoteList title="Left out" items={report.skipped_people} />
      )}
      {report.unused_columns.length > 0 && (
        <NoteList title="Columns that aren’t used" items={report.unused_columns} />
      )}

      {report.rows.length > 0 && (
        <div className="border-border max-h-[18rem] overflow-auto rounded-lg border">
          <table className="w-full min-w-[40rem] border-collapse">
            <thead className="bg-table-head text-text border-border-strong sticky top-0 border-b">
              <tr>
                <th className={TH}>Row</th>
                <th className={TH}>Name</th>
                <th className={TH}>Role</th>
                <th className={TH}>Action</th>
                <th className={TH}>Employee ID</th>
                <th className={TH}>Details</th>
              </tr>
            </thead>
            <tbody>
              {report.rows.map((row, index) => {
                const notes = [
                  row.reason,
                  ...row.warnings,
                  row.fields.length > 0 ? `Sets: ${row.fields.join(', ')}` : '',
                ].filter(Boolean)
                return (
                  <tr
                    key={`${row.row}-${index}`}
                    className="border-border border-b last:border-b-0"
                  >
                    <td className={TD}>{row.row || '—'}</td>
                    <td className={TD}>
                      <span className="text-text block font-medium">
                        {row.name || '—'}
                      </span>
                      <span className="text-text-muted block break-all">{row.email}</span>
                    </td>
                    <td className={TD}>
                      {row.role || '—'}
                      {row.position && (
                        <span className="text-text-muted block">{row.position}</span>
                      )}
                    </td>
                    <td className={TD}>
                      <Badge tone={ACTION_TONES[row.action.toLowerCase()] ?? 'neutral'}>
                        {countLabel(row.action || 'unknown')}
                      </Badge>
                    </td>
                    <td className={TD}>{row.employee_code || '—'}</td>
                    <td className={`${TD} text-text-muted`}>
                      {notes.length > 0
                        ? notes.map((note, i) => (
                            <span key={i} className="block">
                              {note}
                            </span>
                          ))
                        : '—'}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function NoteList({ title, items }: { title: string; items: string[] }) {
  return (
    <div className="border-border rounded-lg border px-3 py-2">
      <p className="text-text text-[0.8rem] font-semibold">{title}</p>
      <ul className="text-text-muted list-disc pl-5 text-[0.8rem]">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </div>
  )
}
