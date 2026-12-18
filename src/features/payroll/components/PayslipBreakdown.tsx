import { useId, useState, type ComponentType, type ReactNode } from 'react'
import { Sensitive } from '../../../components/ui/Sensitive.tsx'
import {
  CalendarIcon,
  ChevronDownIcon,
  CoinsIcon,
  FileTextIcon,
  MinusIcon,
  StoreIcon,
  UserIcon,
  type IconProps,
} from '../../../components/ui/icons.tsx'
import { usePrivacyMode } from '../../../hooks/usePrivacyMode.ts'
import type { Payslip, PayslipLine } from '../../../lib/api/payslips.ts'
import { formatCurrency } from '../../../lib/format.ts'
import { detailRows, detailText, record } from '../utils/payslipDetails.ts'

type Pay = NonNullable<Payslip['pay']>

/** One row of a section: a name (with a line under it), and its value. */
interface Row {
  label: string
  value: string
  note?: string
}

/** The year-to-date fields that describe the totals rather than being one. */
const YEAR_FACTS = ['tax_year', 'since', 'complete']

/**
 * A section of the payslip that folds: an icon, its name with a line saying what it is, a short
 * summary at the right (seen while it is closed), and a chevron.
 */
function FoldSection({
  title,
  icon: Icon,
  hint,
  summary,
  count,
  defaultOpen = false,
  tone = 'accent',
  children,
}: {
  title: string
  icon: ComponentType<IconProps>
  hint: string
  summary?: string
  count?: number
  defaultOpen?: boolean
  tone?: 'accent' | 'danger' | 'muted'
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const { privacyMode } = usePrivacyMode()
  const titleId = useId()
  const bodyId = useId()
  const tile =
    tone === 'danger'
      ? 'bg-danger-bg text-danger'
      : tone === 'muted'
        ? 'bg-surface text-text-muted'
        : 'bg-accent-tint text-accent'

  return (
    <section
      aria-labelledby={titleId}
      data-state={open ? 'open' : 'closed'}
      className="border-border-strong bg-bg border"
    >
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((value) => !value)}
          className={`hover:bg-accent-tint/60 flex w-full cursor-pointer items-center gap-3 border-none px-4 py-3 text-left transition-colors ${open ? 'bg-accent-tint/40' : 'bg-transparent'}`}
        >
          <span
            className={`inline-flex size-9 shrink-0 items-center justify-center rounded-lg ${tile}`}
          >
            <Icon width={17} height={17} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-text flex items-center gap-2 text-[0.92rem] font-semibold">
              <span id={titleId}>{title}</span>
              {count !== undefined && (
                <span className="bg-surface text-text-muted border-border rounded-full border px-2 py-0.5 text-[0.68rem] font-bold">
                  {count}
                </span>
              )}
            </span>
            <span className="text-text-muted text-[0.78rem] font-normal">{hint}</span>
          </span>
          {summary && (
            <span className="text-text shrink-0 text-right text-[0.88rem] font-bold tabular-nums">
              {/* Plain dots in privacy mode: a reveal button can't sit inside this button. */}
              {privacyMode ? '••••••' : summary}
            </span>
          )}
          <ChevronDownIcon
            width={16}
            height={16}
            aria-hidden="true"
            className={`text-text-muted shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h3>
      <div
        id={bodyId}
        inert={!open}
        className={`grid transition-all duration-300 ease-out motion-reduce:transition-none ${
          open ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <div className="border-border-strong border-t">{children}</div>
        </div>
      </div>
    </section>
  )
}

/** Name on the left (and a line under it), the value on the right; one row each. */
function Rows({ rows, empty }: { rows: Row[]; empty: string }) {
  if (rows.length === 0)
    return <p className="text-text-muted m-0 px-4 py-3 text-[0.84rem]">{empty}</p>
  return (
    <dl className="m-0">
      {rows.map((row, index) => (
        <div
          key={`${row.label}-${index}`}
          className="border-border flex items-start justify-between gap-4 border-b px-4 py-2.5 text-[0.86rem] last:border-b-0"
        >
          <dt className="min-w-0">
            <span className="text-text block">{row.label}</span>
            {row.note && (
              <span className="text-text-muted block text-[0.76rem]">{row.note}</span>
            )}
          </dt>
          <dd className="m-0 min-w-0 text-right font-semibold break-words whitespace-pre-line tabular-nums">
            <Sensitive label={row.label}>{row.value}</Sensitive>
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** A sub-heading inside a section (Employee / Company). */
function SubHeading({ children }: { children: ReactNode }) {
  return (
    <h4 className="text-text-muted bg-surface border-border m-0 border-b px-4 py-1.5 text-[0.7rem] font-bold tracking-wide uppercase">
      {children}
    </h4>
  )
}

/** Gross pay − Deductions = Net pay, at the top, so the month reads at a glance. */
function PaySum({
  gross,
  deductions,
  net,
  firstName,
}: {
  gross: string
  deductions: string
  net: string
  firstName: string
}) {
  const sign = (text: string) => (
    <span
      aria-hidden="true"
      className="text-text-muted hidden self-center text-[1.3rem] font-bold sm:block"
    >
      {text}
    </span>
  )
  const tile = (
    label: string,
    value: string,
    caption: string,
    strong = false,
  ): ReactNode => (
    <div
      className={`flex flex-col gap-0.5 border px-4 py-3 ${strong ? 'border-accent bg-accent-tint/60' : 'border-border bg-surface'}`}
    >
      <span className="text-text-muted text-[0.72rem] font-bold tracking-wide uppercase">
        {label}
      </span>
      <span
        className={`text-[1.2rem] leading-tight font-bold tabular-nums ${strong ? 'text-accent' : 'text-text'}`}
      >
        <Sensitive label={label.toLowerCase()}>{value}</Sensitive>
      </span>
      <span className="text-text-muted text-[0.76rem]">{caption}</span>
    </div>
  )
  return (
    <div
      role="group"
      aria-label="How the net pay is worked out"
      className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_auto_1fr_auto_1fr]"
    >
      {tile('Gross pay', gross, 'Before anything is taken off')}
      {sign('−')}
      {tile('Deductions', deductions, 'Tax, NI and other deductions')}
      {sign('=')}
      {tile('Net pay', net, `What ${firstName} takes home`, true)}
    </div>
  )
}

const lineRows = (lines: PayslipLine[], currency: string): Row[] =>
  lines.map((line) => ({
    label: line.label,
    value: formatCurrency(line.amount, currency),
    note: line.detail || undefined,
  }))

/**
 * The payslip's figures, laid out to be read top to bottom: the sum (gross − deductions = net),
 * then sections that fold — Payments and Deductions open, the rest closed with a summary. Every
 * figure and word is the backend's; nothing is added up here.
 */
export function PayslipBreakdown({
  pay,
  currency,
  who,
}: {
  pay: Pay
  currency: string
  who: string
}) {
  const money = (written: string, number: number) =>
    written || formatCurrency(number, currency)
  /** An amount the backend left out is £0.00. */
  const amount = (written: unknown, value: unknown) =>
    (typeof written === 'string' && written) ||
    detailText(value, currency) ||
    formatCurrency(0, currency)
  const firstName = who.trim().split(/\s+/)[0] || 'the employee'

  const gross = money(pay.gross_pay_text, pay.gross_pay)
  const deductions = money(pay.total_deductions_text, pay.total_deductions)
  const net = money(pay.net_pay_text, pay.net_pay)

  const optional = (label: string, value: unknown, note?: string): Row[] => {
    const shown = detailText(value, currency)
    return shown ? [{ label, value: shown, note }] : []
  }

  const taxRows: Row[] = [
    ...optional('Tax code', pay.tax_code, 'Decides how much income tax is taken'),
    ...optional('NI number', pay.ni_number),
    ...optional(
      'NI category',
      pay.ni_category,
      'The letter National Insurance is worked out with',
    ),
    {
      label: 'Taxable gross pay',
      value: amount(pay.taxable_gross_pay_text, pay.taxable_gross_pay),
      note: 'The part of the pay that tax is worked out on',
    },
  ]
  const taxSummary = [
    pay.tax_code && `Tax code ${pay.tax_code}`,
    pay.ni_category && `NI ${pay.ni_category}`,
  ]
    .filter(Boolean)
    .join(' · ')

  const employerNi = amount(pay.employer_ni_text, pay.employer_ni)
  const employerRows: Row[] = [
    { label: 'Employer NI', value: employerNi },
    {
      label: 'Employer pension',
      value: amount(pay.employer_pension_text, pay.employer_pension),
    },
  ]

  // The year so far: the facts about it become a sentence, the totals are rows.
  const year = record(pay.year_to_date)
  const fact = (key: string) => detailText(year[`${key}_text`] ?? year[key])
  const taxYear = fact('tax_year')
  const since = fact('since')
  const notWholeYear = year.complete === false
  const yearRows: Row[] = detailRows(
    Object.fromEntries(
      Object.entries(year).filter(
        ([key]) => !YEAR_FACTS.includes(key.replace(/_text$/, '')),
      ),
    ),
    currency,
  ).map(([label, value]) => ({ label, value }))
  const yearHint = [
    taxYear ? `Totals for the ${taxYear} tax year` : 'Totals so far this tax year',
    since && `counted from ${since}`,
  ]
    .filter(Boolean)
    .join(', ')

  const period = record(pay.period)
  const periodText = detailText(period.label) || detailText(pay.period, '', ' – ')
  const address = detailText(pay.address, '', '\n')
  const personRows: Row[] = [
    { label: 'Name', value: who },
    ...(address ? [{ label: 'Address', value: address }] : []),
    ...(periodText ? [{ label: 'Pay period', value: periodText }] : []),
  ]
  const companyRows: Row[] = (
    typeof pay.company === 'string'
      ? optional('Name', pay.company).map((row): [string, string] => [
          row.label,
          row.value,
        ])
      : detailRows(pay.company)
  ).map(([label, value]) => ({ label, value }))

  return (
    <div className="flex flex-col gap-3">
      <PaySum gross={gross} deductions={deductions} net={net} firstName={firstName} />

      <FoldSection
        title="Payments"
        icon={CoinsIcon}
        hint="What makes up the pay before anything is taken off"
        summary={gross}
        count={pay.payments.length}
        defaultOpen
      >
        <Rows rows={lineRows(pay.payments, currency)} empty="No payments this month." />
      </FoldSection>

      <FoldSection
        title="Deductions"
        icon={MinusIcon}
        tone="danger"
        hint="Taken off the pay: income tax, National Insurance and any others"
        summary={deductions}
        count={pay.deductions.length}
        defaultOpen
      >
        <Rows
          rows={lineRows(pay.deductions, currency)}
          empty="Nothing is taken off this month."
        />
      </FoldSection>

      <FoldSection
        title="Tax and National Insurance"
        icon={FileTextIcon}
        hint="The codes the tax and NI on this payslip are worked out with"
        summary={taxSummary || undefined}
      >
        <Rows rows={taxRows} empty="No tax details." />
      </FoldSection>

      <FoldSection
        title="Employer costs"
        icon={StoreIcon}
        tone="muted"
        hint={`Paid by the company on top of this pay — not taken from ${firstName}'s pay`}
        summary={`Employer NI ${employerNi}`}
      >
        <Rows rows={employerRows} empty="No employer costs." />
      </FoldSection>

      <FoldSection
        title="Year to date"
        icon={CalendarIcon}
        tone="muted"
        hint={yearHint}
        summary={taxYear || undefined}
      >
        {notWholeYear && since && (
          <p className="bg-warning-bg text-warning m-0 px-4 py-2 text-[0.8rem]">
            These totals start in {since}, so they don't cover the whole tax year.
          </p>
        )}
        <Rows rows={yearRows} empty="No totals for this tax year yet." />
      </FoldSection>

      <FoldSection
        title="Employee and company"
        icon={UserIcon}
        tone="muted"
        hint="Who the payslip is for, and from"
        summary={periodText || undefined}
      >
        <SubHeading>Employee</SubHeading>
        <Rows rows={personRows} empty="" />
        {companyRows.length > 0 && (
          <>
            <SubHeading>Company</SubHeading>
            <Rows rows={companyRows} empty="" />
          </>
        )}
      </FoldSection>
    </div>
  )
}
