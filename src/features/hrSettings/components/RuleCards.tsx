import type { ReactNode } from 'react'
import type { HrSettings } from '../../../lib/api/endpoints.ts'
import { DASH, minutes, withUnit } from '../utils/format.ts'
import { CARD, CARD_TITLE, CHIP, Tile } from './SettingsCard.tsx'

/** One fixed rule: its name, then its value at the right, with a line under both. */
function Rule({ label, children }: { label: string; children: ReactNode }) {
  const cell = 'border-border border-b py-2'
  return (
    <>
      <dt className={`${cell} text-hr-muted pr-3`}>{label}</dt>
      <dd
        className={`${cell} text-text m-0 min-w-0 text-right font-semibold break-words`}
      >
        {children}
      </dd>
    </>
  )
}

export function FixedRulesCard({ fixed }: { fixed: HrSettings['fixed'] }) {
  return (
    <section aria-label="Fixed rules" className={`${CARD} flex flex-col gap-1.5 p-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className={CARD_TITLE}>Fixed rules</h2>
        <span className={CHIP}>Read only</span>
      </div>
      <dl className="m-0 grid grid-cols-[auto_minmax(0,1fr)] text-[12px]">
        <Rule label="Security PIN length">
          {withUnit(fixed?.security_pin_length, 'digit')}
        </Rule>
        <Rule label="PIN attempts">{fixed?.pin_max_attempts ?? DASH}</Rule>
        <Rule label="PIN lock time">{minutes(fixed?.pin_lock_minutes)}</Rule>
        <Rule label="Longest open shift">
          {withUnit(fixed?.max_open_shift_hours, 'hour')}
        </Rule>
        <Rule label="Time zone">{fixed?.time_zone || DASH}</Rule>
      </dl>
      <Tile label="Daily flow">
        <p className="text-text m-0">
          {fixed?.flow ? fixed.flow.replace(/->/g, '→') : DASH}
        </p>
      </Tile>
    </section>
  )
}
