import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { ExportButton, ExportStatus } from '../../../components/ui/ExportControls.tsx'
import { DownloadIcon } from '../../../components/ui/icons.tsx'
import { useCsvExport } from '../../../hooks/useCsvExport.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { LeaveListParams } from '../../../lib/api/leave.ts'

const BUTTON =
  'cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors'

/** The name used when the answer's `Content-Disposition` gives none. */
const fallbackName = () => `leave_all_${new Date().toISOString().slice(0, 10)}.csv`

/**
 * **Export CSV** on All employees: it asks first, then one `GET /hr/leave/export` with the filters
 * on screen (no paging). The server builds the file and names it; it is saved as sent. A refusal
 * shows the backend's message and nothing is saved.
 */
export function LeaveExport({ params }: { params: LeaveListParams }) {
  const { state, start, cancel, dismiss } = useCsvExport()
  const [asking, setAsking] = useState(false)

  const download = () => {
    setAsking(false)
    const filters = { ...params }
    delete filters.page
    delete filters.page_size
    void start({
      download: async (signal) => {
        const file = await api.hr.exportLeave(filters, signal)
        return {
          blob: file.blob,
          filename: file.filename || fallbackName(),
          summary: 'leave requests',
        }
      },
    })
  }

  return (
    <>
      <div className="max-w-[16rem] min-w-0 empty:hidden">
        <ExportStatus state={state} onCancel={cancel} onDismiss={dismiss} />
      </div>
      <ExportButton
        label="Export CSV"
        disabled={state.status === 'running'}
        onClick={() => setAsking(true)}
      />
      {asking && (
        <Dialog
          title="Export the leave requests?"
          banded
          icon={
            <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
              <DownloadIcon width={18} height={18} />
            </span>
          }
          onClose={() => setAsking(false)}
          footer={
            <>
              <button
                type="button"
                data-autofocus
                onClick={() => setAsking(false)}
                className={`${BUTTON} border-border bg-bg text-text hover:border-accent`}
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={download}
                className={`${BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
              >
                Yes, export
              </button>
            </>
          }
        >
          <p className="m-0">
            A CSV file of every employee&apos;s leave matching your search and filters.
          </p>
        </Dialog>
      )}
    </>
  )
}
