import {
  CalendarCheckIcon,
  CalendarIcon,
  UsersIcon,
} from '../../../components/ui/icons.tsx'
import type { HrSettings } from '../../../lib/api/endpoints.ts'
import { DASH, totalEmployees } from '../utils/format.ts'
import { CARD, IconBubble, MUTED } from './SettingsCard.tsx'

/** Total Roles, Total Employees, Total Holidays and Week Off, all from the answer. */
export function SettingsFigures({
  settings,
  year,
  loadingYear,
}: {
  settings: HrSettings
  /** The year being asked for. */
  year: number
  /** The holidays in hand are still another year's. */
  loadingYear: boolean
}) {
  const holidays = loadingYear ? null : settings.holidays
  const employees = totalEmployees(settings.roles)
  const figures = [
    {
      label: 'Total Roles',
      value: settings.roles?.length ?? DASH,
      icon: CalendarCheckIcon,
    },
    { label: 'Total Employees', value: employees ?? DASH, icon: UsersIcon },
    {
      label: 'Total Holidays',
      value: holidays ? (holidays.total ?? holidays.items.length) : DASH,
      note: `(Year: ${year})`,
      icon: CalendarCheckIcon,
    },
    {
      label: 'Week Off',
      value: settings.holidays?.week_off_days || DASH,
      icon: CalendarIcon,
    },
  ]

  return (
    <ul
      aria-label="Settings summary"
      className="m-0 grid list-none grid-cols-1 gap-3 p-0 @[30rem]:grid-cols-2 @[60rem]:grid-cols-4"
    >
      {figures.map((figure) => (
        <li
          key={figure.label}
          className={`${CARD} to-accent-tint/70 from-bg flex items-center gap-4 bg-linear-to-br px-5 py-3.5`}
        >
          <IconBubble icon={figure.icon} size="lg" />
          <div className="min-w-0">
            <span className="text-text block text-[13px]">{figure.label}</span>
            <strong className="text-text text-[22px] leading-tight font-bold">
              {figure.value}
            </strong>
            {figure.note && <span className={`${MUTED} ml-1.5`}>{figure.note}</span>}
          </div>
        </li>
      ))}
    </ul>
  )
}
