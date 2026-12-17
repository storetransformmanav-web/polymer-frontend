import { useEffect, useRef, useState } from 'react'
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
  type AttendanceListParams,
  type MonthlyAttendanceParams,
} from '../../../lib/api/endpoints.ts'

const CHOICE =
  'inline-flex h-12 min-w-0 flex-1 cursor-pointer items-center justify-center gap-2.5 rounded-lg border px-4 text-[0.9rem] font-semibold transition-colors'

const PANEL_BUTTON =
  'inline-flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3 text-[0.8rem] font-semibold transition-colors'

type Download = (
  format: AttendanceExportFormat,
  signal: AbortSignal,
) => Promise<{ blob: Blob; filename: string }>

/**
 * **Export** with two choices, **Export (with colours)** (the Excel file) and **CSV**: a window, or
 * with `dropdown` a small panel under the button, laid out like the Sync orders one. Either choice
 * asks for that file once; the server builds and names it.
 */
function ExportWindow({
  request,
  name,
  dropdown = false,
}: {
  request: Download
  name: string
  dropdown?: boolean
}) {
  const { state, start, cancel, dismiss } = useCsvExport()
  const [open, setOpen] = useState(false)
  const busy = state.status === 'running'
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  // A click outside closes the panel (the window has its own backdrop).
  useEffect(() => {
    if (!open || !dropdown) return undefined
    function onPointerDown(event: PointerEvent) {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', onPointerDown)
    return () => document.removeEventListener('pointerdown', onPointerDown)
  }, [open, dropdown])

  const download = (format: AttendanceExportFormat) => {
    setOpen(false)
    void start({
      download: async (signal) => {
        const file = await request(format, signal)
        return {
          blob: file.blob,
          filename: file.filename || `${name}.${format}`,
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
      <div
        ref={root}
        className="relative"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open && dropdown) {
            event.stopPropagation()
            setOpen(false)
            button.current?.focus()
          }
        }}
      >
        <button
          ref={button}
          type="button"
          onClick={() => setOpen((current) => !current)}
          aria-haspopup={dropdown ? 'true' : 'dialog'}
          aria-expanded={open}
          disabled={busy}
          className="border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg border px-3 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50"
        >
          <DownloadIcon width={16} height={16} />
          Export
          <ChevronDownIcon
            width={14}
            height={14}
            aria-hidden="true"
            className={`transition-transform ${open && dropdown ? 'rotate-180' : ''}`}
          />
        </button>
        {open && dropdown && (
          <div
            role="group"
            aria-label="Export Attendance"
            className="border-border bg-bg absolute top-full right-0 z-30 mt-1.5 flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2.5 rounded-xl border p-3 shadow-lg"
          >
            <div className="flex flex-col gap-2">
              <span className="text-text-muted text-[0.68rem] font-bold tracking-wide uppercase">
                Export attendance
              </span>
              <button
                type="button"
                autoFocus
                onClick={() => download('xlsx')}
                className={`${PANEL_BUTTON} bg-accent text-accent-contrast hover:bg-accent-hover border-none`}
              >
                <ExcelIcon width={16} height={16} />
                Export (with colours)
              </button>
            </div>
            <div className="border-border flex flex-col gap-1.5 border-t pt-2.5">
              <button
                type="button"
                onClick={() => download('csv')}
                className={`${PANEL_BUTTON} border-border bg-bg text-text hover:border-accent hover:text-accent hover:bg-accent-tint border border-solid`}
              >
                <DownloadIcon width={14} height={14} />
                CSV
              </button>
              <span className="text-text-muted text-center text-[0.7rem]">
                Plain data for any spreadsheet.
              </span>
            </div>
          </div>
        )}
      </div>
      {open && !dropdown && (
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

/** The month's grid: its month, members, search, role, sort and order; no paging. */
export function AttendanceExport({ params }: { params: MonthlyAttendanceParams }) {
  const filters = { ...params }
  delete filters.page
  delete filters.page_size
  return (
    <ExportWindow
      dropdown
      name={`attendance_${params.month}`}
      request={(format, signal) =>
        api.hr.exportMonthlyAttendance({ ...filters, format }, signal)
      }
    />
  )
}

/** One employee's days: the employee, the dates and the status on screen; no paging. */
export function EmployeeAttendanceExport({ params }: { params: AttendanceListParams }) {
  const filters = { ...params }
  delete filters.page
  delete filters.page_size
  return (
    <ExportWindow
      name={`attendance_${params.date_from}_${params.date_to}`}
      request={(format, signal) =>
        api.hr.exportAttendance({ ...filters, format }, signal)
      }
    />
  )
}
