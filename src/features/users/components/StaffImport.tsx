import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useRef, useState, type DragEvent } from 'react'
import { InAppBar } from '../../../components/ui/AppBarSlot.tsx'
import { CheckField } from '../../../components/ui/CheckField.tsx'
import {
  BUTTON_PLAIN,
  BUTTON_PRIMARY,
  formatBytes,
} from '../../../components/ui/csvImport/importFormat.ts'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import { PaperclipIcon, SpinnerIcon, UploadIcon } from '../../../components/ui/icons.tsx'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  StaffExistingMode,
  StaffImportAnswer,
} from '../../../lib/api/staffImport.ts'
import { downloadBlob } from '../../../lib/download.ts'
import {
  buildSampleStaffCsv,
  checkStaffFile,
  EXISTING_MODES,
  SAMPLE_STAFF_FILENAME,
} from '../utils/staffImport.ts'
import { useAssignableShops } from '../hooks/useAssignableShops.ts'
import { StaffImportReportView } from './StaffImportReport.tsx'

interface StaffImportProps {
  /** False while the list is not on screen (a user's page, the Add user form). */
  visible?: boolean
}

/**
 * **Import** in the top bar of the User Management page (`InAppBar`): a staff CSV (`POST
 * /hr/import/employees`). Three screens in one window — choose the file and how existing people
 * are handled, **Check file** (`dry_run=true`: nothing is saved, every row says what would
 * happen), then **Import** (`dry_run=false`) and its result. Both calls are never retried. Every
 * word and figure is the backend's.
 */
export function StaffImport({ visible = true }: StaffImportProps) {
  const queryClient = useQueryClient()
  const input = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  // The stores that can be given to new Office, Warehouse and Driver users, asked once the window opens.
  const stores = useAssignableShops(open)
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
                    See the sample CSV for the columns — up to 25 MB.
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
                label="Store for new Office, Warehouse and Driver users"
                value={store}
                options={[{ value: '', label: 'No store' }, ...stores.options]}
                onChange={setStore}
                disabled={busy}
              />
              <p className="text-text-muted -mt-2 text-[0.76rem]">
                {stores.isLoading
                  ? 'Loading stores…'
                  : "HR users don't get a store. Leave empty to add stores later on the Users screen."}
              </p>
              {stores.error && <FormMessage tone="error">{stores.error}</FormMessage>}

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
              <StaffImportReportView
                report={report}
                done={step === 'done'}
                message={(result ?? checked)?.message ?? ''}
              />
              {error && <FormMessage tone="error">{error}</FormMessage>}
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
