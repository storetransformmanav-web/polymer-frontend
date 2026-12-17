import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { ExportStatus } from '../../../components/ui/ExportControls.tsx'
import {
  ChevronDownIcon,
  DownloadIcon,
  ExcelIcon,
} from '../../../components/ui/icons.tsx'
import { useCsvExport } from '../../../hooks/useCsvExport.ts'
import {
  api,
  type AttendanceExportFormat,
  type MonthlyAttendanceParams,
} from '../../../lib/api/endpoints.ts'

const CHOICE =
  'inline-flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-lg border px-4 text-[0.9rem] font-semibold transition-colors'

/**
 * **Export** on the month's grid: it opens a window with **Export (with colours)** (the Excel
 * file) and **CSV**. Either sends one `GET /hr/attendance/monthly/export`
 * with the grid's month, members, search, role, sort and order; the server builds the file.
 */
export function AttendanceExport({ params }: { params: MonthlyAttendanceParams }) {
  const { state, start, cancel, dismiss } = useCsvExport()
  const [open, setOpen] = useState(false)
  const busy = state.status === 'running'

  const download = (format: AttendanceExportFormat) => {
    setOpen(false)
    const filters = { ...params }
    delete filters.page
    delete filters.page_size
    void start({
      download: async (signal) => {
        const file = await api.hr.exportMonthlyAttendance({ ...filters, format }, signal)
        return {
          blob: file.blob,
          filename: file.filename || `attendance_${params.month}.${format}`,
          summary: 'attendance',
        }
      },
    })
  }

  return (
    <>
      <div className="max-w-[16rem] min-w-0 empty:hidden">
        <ExportStatus state={state} onCancel={cancel} onDismiss={dismiss} />
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        disabled={busy}
        className="border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
      >
        <DownloadIcon width={16} height={16} />
        Export
        <ChevronDownIcon width={14} height={14} aria-hidden="true" />
      </button>
      {open && (
        <Dialog
          title="Export Attendance"
          role="dialog"
          wide
          banded
          plain
          subtitle="Export plain data for any spreadsheet."
          icon={
            <span className="bg-surface text-text-muted inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-lg">
              <DownloadIcon width={24} height={24} />
            </span>
          }
          onClose={() => setOpen(false)}
          footer={null}
        >
          <div className="flex flex-col gap-3 pt-1 sm:flex-row">
            <button
              type="button"
              data-autofocus
              onClick={() => download('xlsx')}
              className={`${CHOICE} border-accent bg-accent-tint text-accent hover:bg-accent hover:text-accent-contrast`}
            >
              <ExcelIcon width={22} height={22} className="shrink-0" />
              Export (with colours)
            </button>
            <button
              type="button"
              onClick={() => download('csv')}
              className={`${CHOICE} border-border-strong bg-bg text-text hover:border-accent hover:text-accent`}
            >
              <DownloadIcon width={18} height={18} />
              CSV
            </button>
          </div>
        </Dialog>
      )}
    </>
  )
}
