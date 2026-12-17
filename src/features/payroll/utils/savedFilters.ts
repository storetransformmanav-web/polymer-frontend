import { z } from 'zod'
import { PAYROLL_PERIODS, PAYROLL_SORTS } from '../../../lib/api/payroll.ts'
import type { PayrollFilters } from '../hooks/usePayroll.ts'

/**
 * This tab only, so a page refresh keeps the period and filters. The search text is left out: it
 * is usually a person's name.
 */
const KEY = 'polymer-crm:payroll-filters'

const savedSchema = z.object({
  /** Whose filters these are: another person signing in starts afresh. */
  user: z.string(),
  filters: z.object({
    period: z.enum(PAYROLL_PERIODS),
    anchor: z.string(),
    search: z.string(),
    role: z.string(),
    salaryType: z.string(),
    payment: z.string(),
    confirmation: z.string(),
    sort: z.enum(PAYROLL_SORTS),
    order: z.enum(['asc', 'desc']),
    page: z.number().int().positive(),
    pageSize: z.number().int().positive(),
  }),
})

export function readSavedFilters(user: string): PayrollFilters | null {
  try {
    const saved = savedSchema.parse(JSON.parse(sessionStorage.getItem(KEY) ?? 'null'))
    return saved.user === user ? saved.filters : null
  } catch {
    return null
  }
}

export function saveFilters(user: string, filters: PayrollFilters): void {
  try {
    sessionStorage.setItem(
      KEY,
      JSON.stringify({ user, filters: { ...filters, search: '' } }),
    )
  } catch {
    // No storage: the filters simply don't survive a refresh.
  }
}
