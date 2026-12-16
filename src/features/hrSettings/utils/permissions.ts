import type { BadgeTone } from '../../../components/ui/badgeTones.ts'
import type { AreaAccess, RoleFeature } from '../../../lib/api/rolePermissions.ts'

/** What a role may do in one area, as one choice. */
export type Level = 'none' | 'view' | 'manage'

export const levelOf = (access?: Partial<AreaAccess>): Level =>
  access?.manage ? 'manage' : access?.view ? 'view' : 'none'

/** What a level sends for an area: Manage includes view, and No access clears both. */
export const accessOf = (level: Level): AreaAccess => ({
  view: level !== 'none',
  manage: level === 'manage',
})

export const LEVEL_WORDS: Record<Level, string> = {
  none: 'No access',
  view: 'Can view',
  manage: 'Can manage',
}

/** The pill's colour for each level: manage green, view blue, none grey. */
export const LEVEL_TONES: Record<Level, BadgeTone> = {
  none: 'neutral',
  view: 'info',
  manage: 'success',
}

/** The areas a role can be given: an area limited to certain roles (`only_roles`) is left out otherwise. */
export const featuresFor = (features: RoleFeature[], role: string): RoleFeature[] =>
  features.filter((feature) => !feature.onlyRoles || feature.onlyRoles.includes(role))

/** The backend's headings, in the order the areas come. */
export function groupFeatures(
  features: RoleFeature[],
): { group: string; items: RoleFeature[] }[] {
  const groups: { group: string; items: RoleFeature[] }[] = []
  for (const feature of features) {
    const last = groups[groups.length - 1]
    if (last && last.group === feature.group) last.items.push(feature)
    else groups.push({ group: feature.group, items: [feature] })
  }
  return groups
}

/** A readable name for an area the backend gives no label for: `sage_orders` → "Sage orders". */
export const areaName = (feature: RoleFeature): string =>
  feature.label ||
  feature.area.replace(/_/g, ' ').replace(/^./, (letter) => letter.toUpperCase())
