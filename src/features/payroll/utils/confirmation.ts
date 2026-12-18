import type { PayrollConfirmAnswer, PayrollRow } from '../../../lib/api/payroll.ts'
import { formatCurrency } from '../../../lib/format.ts'
import { firstPersonName } from '../../../lib/personName.ts'
import { formatDay } from './payslipView.ts'

/** What a row says about its pay confirmation, under whichever of the likely names it comes. */

const record = (value: unknown): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}

const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '')

const words = (status: string) => {
  const plain = status.replace(/_/g, ' ')
  return plain.charAt(0).toUpperCase() + plain.slice(1)
}

export type ConfirmationTone = 'confirmed' | 'changed' | 'open'

export interface Confirmation {
  tone: ConfirmationTone
  label: string
  /** Who confirmed it, and on which day; '' when the answer doesn't say. */
  by: string
  on: string
}

/** Null when the row says nothing about confirmation (the page then shows a dash). */
export function rowConfirmation(row: PayrollRow): Confirmation | null {
  const nested = record(row.confirmation)
  const status = (
    text(row.confirmation) ||
    text(row.confirmation_status) ||
    text(nested.status)
  ).toLowerCase()
  const changed =
    row.changed_since_confirmation === true ||
    row.needs_reconfirm === true ||
    nested.changed === true ||
    status.includes('change')
  const label = text(row.confirmation_label) || text(nested.label)
  if (!status && !label && !changed) return null
  const tone: ConfirmationTone = changed
    ? 'changed'
    : status === 'confirmed'
      ? 'confirmed'
      : 'open'
  const at = text(row.confirmed_at) || text(nested.confirmed_at)
  return {
    tone,
    label: label || (changed ? 'Changed, confirm again' : words(status)),
    by: firstPersonName(
      row.confirmed_by_name,
      row.confirmed_by,
      nested.confirmed_by_name,
      nested.confirmed_by,
    ),
    on: at ? formatDay(at) : '',
  }
}

export const CONFIRMATION_TONE: Record<ConfirmationTone, string> = {
  confirmed: 'bg-success-bg text-success',
  changed: 'bg-warning-bg text-warning',
  open: 'bg-accent-tint text-text-muted',
}

/** Net pay as the backend words it; '' until it sends one. */
export function rowNetPay(row: PayrollRow, currency: string): string {
  const written = text(row.net_pay_text) || text(row.pay?.net_pay_text)
  if (written) return written
  const amount = row.net_pay ?? row.pay?.net_pay
  if (amount === null || amount === undefined || amount === '') return ''
  const value = Number(amount)
  return Number.isFinite(value) ? formatCurrency(value, currency) : ''
}

/** Whether the pay file was downloaded; null when the answer doesn't say. */
export function rowDownloaded(row: PayrollRow): { done: boolean; on: string } | null {
  const at = text(row.downloaded_at)
  if (at) return { done: true, on: formatDay(at) }
  if (typeof row.downloaded === 'boolean') return { done: row.downloaded, on: '' }
  return row.downloaded_at === null ? { done: false, on: '' } : null
}

/**
 * Who a confirm answer did not save (`unsaved`), and which of them the backend would take with its
 * warnings accepted (`acceptable`). A blocked answer with no `skipped` list saved nobody. A skip
 * that names nobody is read as everyone sent — unless only one person was — so nobody is shown as
 * confirmed by mistake.
 */
export function notSaved(
  answer: PayrollConfirmAnswer,
  codes: string[],
): { unsaved: string[]; acceptable: string[] } {
  if (!answer.skipped.length)
    return answer.blocked
      ? { unsaved: codes, acceptable: codes }
      : { unsaved: [], acceptable: [] }
  const unsaved = new Set<string>()
  const acceptable = new Set<string>()
  const refused = new Set<string>()
  for (const skip of answer.skipped) {
    const code = skip.code || (codes.length === 1 ? codes[0] : '')
    for (const target of code ? [code] : codes) {
      unsaved.add(target)
      if (skip.canAccept && code) acceptable.add(target)
      else refused.add(target)
    }
  }
  return {
    unsaved: codes.filter((code) => unsaved.has(code)),
    acceptable: codes.filter((code) => acceptable.has(code) && !refused.has(code)),
  }
}
