import { useState } from 'react'
import { Dialog } from '../../../components/ui/Dialog.tsx'
import { FormMessage } from '../../../components/ui/FormMessage.tsx'
import {
  AlertTriangleIcon,
  CalendarIcon,
  ClockIcon,
  PoundIcon,
  ListChecksIcon,
  SlidersIcon,
  type IconProps,
} from '../../../components/ui/icons.tsx'
import type { ComponentType } from 'react'

/** A different icon for each rule, in the order the backend sends them. */
const RULE_ICONS: ComponentType<IconProps>[] = [
  ClockIcon,
  PoundIcon,
  CalendarIcon,
  AlertTriangleIcon,
]
import { currencySymbol, formatDateTimeAmPm } from '../../../lib/format.ts'
import type { PayrollSettings } from '../../../lib/api/payroll.ts'
import { useSavePayrollSettings } from '../hooks/usePayroll.ts'
import {
  buildSettingsGroup,
  SettingsGroup,
  startSettingsGroup,
  type GroupDraft,
} from './PayrollSettingsGroup.tsx'

interface PayrollSettingsDialogProps {
  settings: PayrollSettings
  onClose: () => void
  onDone: (message: string) => void
}

/**
 * The payroll settings: the overtime rate (pounds per hour), the office details printed on the
 * payslip and the pension. Save checks the number, then asks once; only "Yes, update" sends `PUT /hr/payroll/settings`. A refusal shows the backend's own
 * message inside the question, which stays open. Off while the backend says it is not set up.
 */
export function PayrollSettingsDialog({
  settings,
  onClose,
  onDone,
}: PayrollSettingsDialogProps) {
  const { save, isSaving, error } = useSavePayrollSettings()
  const [value, setValue] = useState(String(settings.overtime_rate))
  const [asking, setAsking] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)

  const [companyStart] = useState(() => startSettingsGroup(settings.company))
  const [pensionStart] = useState(() => startSettingsGroup(settings.pension))
  const [company, setCompany] = useState<GroupDraft>(companyStart)
  const [pension, setPension] = useState<GroupDraft>(pensionStart)

  const symbol = currencySymbol(settings.currency || 'GBP')
  const rate = Number(value)
  const rateChanged = value.trim() !== '' && rate !== settings.overtime_rate
  const companyBody = buildSettingsGroup(settings.company, companyStart, company)
  const pensionBody = buildSettingsGroup(settings.pension, pensionStart, pension)
  const changed = rateChanged || !!companyBody || !!pensionBody

  function check() {
    if (value.trim() === '' || !Number.isFinite(rate) || rate < 0) {
      setProblem('Enter a rate of 0 or more.')
      return
    }
    setProblem(null)
    setAsking(true)
  }

  async function confirm() {
    try {
      const answer = await save({
        ...(rateChanged ? { overtime_rate: rate } : {}),
        ...(companyBody ? { company: companyBody } : {}),
        ...(pensionBody ? { pension: pensionBody } : {}),
      })
      onDone(answer.message || 'Payroll settings updated.')
    } catch {
      // The backend's message shows below; the question stays open.
    }
  }

  const button =
    'cursor-pointer rounded-lg border px-4 py-2 text-[0.85rem] font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50'

  return (
    <Dialog
      title="Payroll rules & settings"
      role="dialog"
      extraWide
      banded
      icon={
        <span className="bg-accent-tint text-accent inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full">
          <SlidersIcon width={18} height={18} />
        </span>
      }
      subtitle={
        asking
          ? 'Are you sure you want to update this?'
          : 'How pay is worked out, and the settings you can change'
      }
      onClose={onClose}
      closeDisabled={isSaving}
      footer={
        asking ? (
          <>
            <button
              type="button"
              data-autofocus
              disabled={isSaving}
              onClick={() => setAsking(false)}
              className={`${button} border-border bg-bg text-text hover:border-accent`}
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void confirm()}
              className={`${button} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
            >
              {isSaving ? 'Updating…' : 'Yes, update'}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={onClose}
              className={`${button} border-border bg-bg text-text hover:border-accent`}
            >
              Close
            </button>
            <button
              type="button"
              disabled={!settings.ready || !changed}
              onClick={check}
              className={`${button} bg-accent text-accent-contrast hover:bg-accent-hover border-transparent`}
            >
              Save settings
            </button>
          </>
        )
      }
    >
      <div className="flex flex-col gap-5">
        {!settings.ready && (
          <FormMessage tone="info">
            Payroll is not set up yet, so settings can’t be changed.
          </FormMessage>
        )}
        <section aria-label="Overtime rate">
          <h3 className="m-0 mb-2.5 flex flex-wrap items-center gap-2 text-[0.95rem] font-bold">
            <PoundIcon width={18} height={18} className="text-accent" />
            Overtime rate
            <span className="bg-accent-tint text-accent rounded-full px-2 py-0.5 text-[0.65rem] font-bold tracking-wide uppercase">
              You can change this
            </span>
          </h3>
          {asking && !rateChanged ? (
            <p className="text-text-muted m-0 text-[0.85rem]">Not changed.</p>
          ) : asking ? (
            <p className="border-border bg-surface m-0 border px-4 py-3.5 text-[0.95rem]">
              Overtime rate:{' '}
              <strong>{settings.overtime_rate_text || settings.overtime_rate}</strong> →{' '}
              <strong>
                {symbol}
                {rate}
              </strong>
            </p>
          ) : (
            <div className="border-border bg-surface flex flex-wrap items-center gap-x-5 gap-y-3 border px-4 py-3.5">
              <div className="flex items-center gap-2.5">
                <label htmlFor="payroll-overtime-rate" className="sr-only">
                  Overtime rate ({symbol} per hour)
                </label>
                <span className="text-[1.3rem] font-bold">{symbol}</span>
                <input
                  id="payroll-overtime-rate"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="0.01"
                  value={value}
                  disabled={!settings.ready}
                  onChange={(event) => setValue(event.target.value)}
                  className="border-border bg-bg text-text focus:border-accent h-11 w-32 rounded-lg border px-3 text-right text-[1.15rem] font-bold outline-none"
                />
                <span className="text-text-muted text-[0.88rem]">per overtime hour</span>
              </div>
              <p className="text-text-muted m-0 min-w-[14rem] flex-1 text-[0.82rem] leading-normal">
                One price for everyone. Enter <strong className="text-text">0</strong> if
                overtime is not paid.
                {settings.updated_at && (
                  <>
                    <br />
                    <span className="text-[0.76rem]">
                      Last saved {formatDateTimeAmPm(settings.updated_at)}
                      {settings.updated_by ? ` by ${settings.updated_by}` : ''}
                    </span>
                  </>
                )}
              </p>
            </div>
          )}
          {(problem || error) && (
            <div className="mt-2">
              <FormMessage tone="error">{problem ?? error ?? ''}</FormMessage>
            </div>
          )}
        </section>

        <SettingsGroup
          title="Office details"
          source={settings.company}
          draft={company}
          start={companyStart}
          asking={asking}
          disabled={!settings.ready}
          onChange={setCompany}
        />
        <SettingsGroup
          title="Pension"
          source={settings.pension}
          draft={pension}
          start={pensionStart}
          asking={asking}
          disabled={!settings.ready}
          onChange={setPension}
        />

        {!asking && settings.rules.length > 0 && (
          <section aria-label="How pay is worked out">
            <h3 className="m-0 flex items-center gap-2 text-[0.95rem] font-bold">
              <ListChecksIcon width={18} height={18} className="text-accent" />
              How pay is worked out
            </h3>
            <p className="text-text-muted m-0 mt-0.5 text-[0.78rem]">
              Set by the system. Read only.
            </p>
            <ol className="m-0 mt-1 flex max-h-[40vh] list-none flex-col overflow-y-auto p-0">
              {settings.rules.map((rule, index) => {
                const Icon = RULE_ICONS[index % RULE_ICONS.length]
                return (
                  <li
                    key={`${index}-${rule}`}
                    className="border-border flex items-start gap-3.5 border-b py-3.5 last:border-b-0"
                  >
                    <span
                      aria-hidden="true"
                      className="bg-accent-tint text-accent inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[0.85rem] font-bold"
                    >
                      {index + 1}
                    </span>
                    <span className="min-w-0 flex-1 text-[0.9rem] leading-relaxed">
                      {rule}
                    </span>
                    <Icon
                      width={18}
                      height={18}
                      className="text-accent mt-1 shrink-0 opacity-80"
                    />
                  </li>
                )
              })}
            </ol>
          </section>
        )}
      </div>
    </Dialog>
  )
}
