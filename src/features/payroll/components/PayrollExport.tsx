import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { InAppBar } from '../../../components/ui/AppBarSlot.tsx'
import { ExportButton, ExportStatus } from '../../../components/ui/ExportControls.tsx'
import { useCsvExport } from '../../../hooks/useCsvExport.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type { PayrollParams } from '../../../lib/api/payroll.ts'
import { withoutSummaryRows } from '../utils/format.ts'
import { DownloadPayDialog } from './DownloadPayDialog.tsx'

interface PayrollExportProps {
  /** The filters behind the list, without paging. */
  params: PayrollParams
  label: string
  total: number
  /** Ticked employee IDs: only their pay is downloaded. */
  selected: string[]
  /** False while an employee's page is open; a running export carries on. */
  visible?: boolean
}

const stamp = () => {
  const d = new Date()
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`
}

/**
 * **Download CSV** in the top bar (`InAppBar`): it asks first, then one `GET /hr/payroll/export` with
 * the page's own filters and no paging (`employees=` when rows are ticked); the backend builds the
 * CSV and the browser saves it (Excel-friendly). Progress with Cancel stays beside the button; a
 * refusal shows the backend's message and nothing is saved.
 */
export function PayrollExport({
  params,
  label,
  total,
  selected,
  visible = true,
}: PayrollExportProps) {
  const { state, start, cancel, dismiss } = useCsvExport()
  const queryClient = useQueryClient()
  const [asking, setAsking] = useState(false)
  const count = selected.length

  const download = () => {
    setAsking(false)
    void start({
      read: async (signal) => {
        const csv = await api.hr.exportPayroll(
          count ? { ...params, employees: selected.join(',') } : params,
          signal,
        )
        // The list may now mark these as downloaded.
        void queryClient.invalidateQueries({ queryKey: ['payroll'] })
        return withoutSummaryRows(csv, 'Employee')
      },
      filename: () =>
        `payroll_${label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}_${stamp()}.csv`,
      format: 'excel',
      summary: `payroll for ${label}`,
    })
  }

  return (
    <InAppBar>
      <div className={visible ? 'contents' : 'hidden'}>
        <div className="max-w-[16rem] min-w-0">
          <ExportStatus state={state} onCancel={cancel} onDismiss={dismiss} />
        </div>
        <ExportButton
          label={count ? `Download selected (${count})` : 'Download CSV'}
          disabled={state.status === 'running' || total === 0}
          onClick={() => setAsking(true)}
        />
      </div>
      {asking && visible && (
        <DownloadPayDialog
          who={
            count
              ? `${count} selected ${count === 1 ? 'employee' : 'employees'}`
              : 'every employee matching your search and filters'
          }
          periodLabel={label}
          onClose={() => setAsking(false)}
          onConfirm={download}
        />
      )}
    </InAppBar>
  )
}
