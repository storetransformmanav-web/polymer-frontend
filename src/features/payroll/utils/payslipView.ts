/** Badge colours for a payment status (`paid` green, `pending` amber, anything else neutral). */
export function paymentTone(status: string): string {
  const key = status.toLowerCase()
  if (key === 'paid') return 'bg-success-bg text-success'
  if (key === 'pending') return 'bg-warning-bg text-warning'
  return 'bg-accent-tint text-text-muted'
}

/** `2026-11-30` → "30 Nov 2026"; anything that is not a day is shown as it is. */
export function formatDay(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value)
  if (!match) return value
  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  )
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/** The payment status a list row carries, whichever of the likely fields the backend uses. */
export function rowPayment(row: {
  payment_status: string
  payslip_status: string
  payment_status_label: string
}): { status: string; label: string } {
  const status = (row.payment_status || row.payslip_status).toLowerCase()
  return {
    status,
    label:
      row.payment_status_label ||
      (status ? status[0].toUpperCase() + status.slice(1) : ''),
  }
}

/** The calendar month a payslip says it is for (`YYYY-MM`); '' when it doesn't say. */
export function payslipMonthOf(payslip: { month: string }): string {
  return /^\d{4}-\d{2}/.test(payslip.month) ? payslip.month.slice(0, 7) : ''
}

/**
 * True when the backend answered with another month's payslip than the one asked for: nothing
 * may then be changed, paid or downloaded from it for the month on screen.
 */
export function isOtherMonth(payslip: { month: string }, month: string): boolean {
  const own = payslipMonthOf(payslip)
  return own !== '' && own !== month
}
