import type { ComponentType } from 'react'
import {
  GlobeIcon,
  HourglassIcon,
  InfoIcon,
  LayersIcon,
  LockIcon,
  ShieldCheckIcon,
  StopwatchIcon,
  type IconProps,
} from '../../../components/ui/icons.tsx'
import type { HrSettings } from '../../../lib/api/endpoints.ts'
import { DASH, flowText, minutes, withUnit } from '../utils/format.ts'
import { CARD, CardHeader, CHIP } from './SettingsCard.tsx'

export function FixedRulesCard({ fixed }: { fixed: HrSettings['fixed'] }) {
  const rules: {
    label: string
    value: string | number
    icon: ComponentType<IconProps>
  }[] = [
    {
      label: 'Security PIN length',
      value: withUnit(fixed?.security_pin_length, 'digit'),
      icon: LockIcon,
    },
    {
      label: 'PIN attempts',
      value: fixed?.pin_max_attempts ?? DASH,
      icon: ShieldCheckIcon,
    },
    {
      label: 'PIN lock time',
      value: minutes(fixed?.pin_lock_minutes),
      icon: HourglassIcon,
    },
    {
      label: 'Longest open shift',
      value: withUnit(fixed?.max_open_shift_hours, 'hour'),
      icon: StopwatchIcon,
    },
    { label: 'Time zone', value: fixed?.time_zone || DASH, icon: GlobeIcon },
  ]

  return (
    <section aria-label="Fixed rules" className={`${CARD} flex flex-col gap-3 p-4`}>
      <CardHeader
        icon={LayersIcon}
        title="Fixed Rules"
        note="System rules for attendance and access control"
      >
        <span className={CHIP}>Read only</span>
      </CardHeader>
      <dl className="m-0 flex flex-col">
        {rules.map((rule) => (
          <div key={rule.label} className="flex items-center gap-4">
            <span aria-hidden="true" className="text-text flex w-8 justify-center">
              <rule.icon width={19} height={19} />
            </span>
            <div className="border-border flex min-w-0 flex-1 items-center justify-between gap-3 border-b py-2.5">
              <dt className="text-text">{rule.label}</dt>
              <dd className="text-text m-0 min-w-0 text-right font-bold break-words">
                {rule.value}
              </dd>
            </div>
          </div>
        ))}
      </dl>
      <div className="bg-accent-tint flex items-start gap-3 rounded-[14px] px-3.5 py-3">
        <span aria-hidden="true" className="text-hr-accent shrink-0">
          <InfoIcon width={26} height={26} />
        </span>
        <div className="min-w-0">
          <h3 className="text-text m-0 text-[13px] font-bold">Daily Flow</h3>
          <p className="text-text m-0">{flowText(fixed?.flow)}</p>
        </div>
      </div>
    </section>
  )
}
