import { Badge } from '../../../components/ui/Badge.tsx'
import {
  DETAIL_TD as TD,
  DETAIL_TH as TH,
} from '../../../components/ui/DetailSection.tsx'
import { StatusSelect } from '../../../components/ui/StatusSelect.tsx'
import type { RoleFeature } from '../../../lib/api/rolePermissions.ts'
import { areaName, groupFeatures, type Level } from '../utils/permissions.ts'

const word = (yes: boolean) => (yes ? 'Yes' : 'No')

/**
 * The permissions grid, drawn like a user's Security & Access → Permissions: the backend's headings
 * (`GET /roles` `features`), then a row per area with **Can view** and **Can manage**, each a small
 * Yes / No dropdown, so every permission can be changed. Can manage Yes also turns Can view on, and Can view No also turns Can manage off. It only shows and
 * reports a choice per area; whoever uses it decides what is saved.
 */
export function RolePermissionsTable({
  features,
  value,
  disabled = false,
  onChange,
}: {
  features: RoleFeature[]
  /** The level chosen for each area (an area missing from it is No access). */
  value: Record<string, Level>
  disabled?: boolean
  onChange: (area: string, level: Level) => void
}) {
  function cell(feature: RoleFeature, kind: 'view' | 'manage') {
    const level = value[feature.area] ?? 'none'
    const on = kind === 'view' ? level !== 'none' : level === 'manage'
    if (disabled) return <Badge tone={on ? 'success' : 'neutral'}>{word(on)}</Badge>
    const next = (yes: boolean): Level =>
      kind === 'view'
        ? yes
          ? level === 'manage'
            ? 'manage'
            : 'view'
          : 'none'
        : yes
          ? 'manage'
          : level !== 'none'
            ? 'view'
            : 'none'
    const name = `${kind === 'view' ? 'Can view' : 'Can manage'} ${areaName(feature)}`
    return (
      <StatusSelect
        title={name}
        label={`${name}: ${word(on)}`}
        menuLabel={name}
        widthClass="w-16"
        value={on ? 'yes' : 'no'}
        valueLabel={word(on)}
        valueTone={on ? 'success' : 'neutral'}
        options={[true, false].map((yes) => ({
          value: yes ? 'yes' : 'no',
          label: word(yes),
          tone: yes ? ('success' as const) : ('neutral' as const),
        }))}
        onChange={(picked) => onChange(feature.area, next(picked === 'yes'))}
      />
    )
  }

  return (
    <div className="border-border-strong max-h-80 overflow-auto rounded-lg border">
      <table className="w-full min-w-[320px] border-collapse">
        <thead className="sticky top-0 z-[1]">
          <tr>
            <th className={TH}>Area</th>
            <th className={TH}>Can view</th>
            <th className={TH}>Can manage</th>
          </tr>
        </thead>
        <tbody>
          {groupFeatures(features).map(({ group, items }) => [
            group ? (
              <tr key={`group-${group}`} className="bg-accent-tint/40">
                <td
                  colSpan={3}
                  className="text-text-muted px-3 py-1.5 text-[0.68rem] font-bold tracking-wide uppercase"
                >
                  {group}
                </td>
              </tr>
            ) : null,
            ...items.map((feature) => (
              <tr
                key={feature.area}
                className="border-border even:bg-surface border-b last:border-b-0"
              >
                <td className={`${TD} font-semibold`}>{areaName(feature)}</td>
                <td className={TD}>{cell(feature, 'view')}</td>
                <td className={TD}>{cell(feature, 'manage')}</td>
              </tr>
            )),
          ])}
        </tbody>
      </table>
    </div>
  )
}
