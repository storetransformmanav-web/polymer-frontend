import type { FileExportJob } from '../../../hooks/useCsvExport.ts'
import type { api } from '../../../lib/api/endpoints.ts'
import type { SalesOverviewParams } from '../../../lib/api/salesOverview.ts'
import { salesWorkbook } from './salesWorkbook.ts'

/**
 * The server's sales report for what the dashboard shows: its store and its period (none = the
 * backend's default period), saved as an Excel workbook with a tab per list. The server names
 * the file; the fallback is only for an answer without a name.
 */
export function salesExportJob(
  request: typeof api.products.salesExport,
  { shop, date_from, date_to }: SalesOverviewParams,
): FileExportJob {
  return {
    download: async (signal) => {
      const file = await request(
        {
          ...(shop ? { shop } : {}),
          ...(date_from ? { date_from } : {}),
          ...(date_to ? { date_to } : {}),
        },
        signal,
      )
      const store = (shop ?? '').replace(/[^a-z0-9-]+/gi, '-') || 'all-stores'
      const name = file.filename || `sales_report_${store}.csv`
      return {
        blob: salesWorkbook(await file.blob.text()),
        filename: `${name.replace(/\.csv$/i, '')}.xlsx`,
        summary:
          file.total === null
            ? 'the sales report'
            : `${file.total.toLocaleString('en-GB')} products`,
      }
    },
  }
}
