import type { ReactNode } from 'react'
import { ShieldCheckIcon } from '../../../components/ui/icons.tsx'
import type { HrSettings } from '../../../lib/api/endpoints.ts'
import { DASH, minutes, withUnit } from '../utils/format.ts'
import { CARD, CARD_TITLE, CHIP, Tile } from './SettingsCard.tsx'

/** One fixed rule: its name over its value, with a thin line between neighbours. */
function Rule({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="border-border min-w-0 flex-1 basis-28 border-l pl-4 first:border-l-0 first:pl-0">
      <dt className="text-hr-muted">{label}</dt>
      <dd className="text-text m-0 mt-1 text-[15px] font-bold break-words">{children}</dd>
    </div>
  )
}

export function FixedRulesCard({ fixed }: { fixed: HrSettings['fixed'] }) {
  return (
    <section aria-label="Fixed rules" className={`${CARD} flex flex-col gap-2.5 p-3.5`}>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h2 className={`${CARD_TITLE} flex items-center gap-2`}>
          <ShieldCheckIcon width={20} height={20} className="text-hr-accent" />
          Fixed rules
        </h2>
        <span className={CHIP}>Read only</span>
      </div>
      <dl className="border-border m-0 flex flex-wrap gap-x-0 gap-y-3 border-t pt-3 text-[12px]">
        <Rule label="Security PIN Length">
          {withUnit(fixed?.security_pin_length, 'digit')}
        </Rule>
        <Rule label="PIN Attempts">{fixed?.pin_max_attempts ?? DASH}</Rule>
        <Rule label="PIN Lock Time">{minutes(fixed?.pin_lock_minutes)}</Rule>
        <Rule label="Longest Open Shift">
          {withUnit(fixed?.max_open_shift_hours, 'hour')}
        </Rule>
        <Rule label="Time Zone">{fixed?.time_zone || DASH}</Rule>
      </dl>
      <Tile label="Daily flow">
        <p className="text-text m-0">
          {fixed?.flow ? fixed.flow.replace(/->/g, '→') : DASH}
        </p>
      </Tile>
    </section>
  )
}
