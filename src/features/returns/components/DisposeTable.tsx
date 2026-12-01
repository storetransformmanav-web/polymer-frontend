import { useQuery } from '@tanstack/react-query'
import { SelectField } from '../../../components/ui/SelectField.tsx'
import { api } from '../../../lib/api/endpoints.ts'
import {
  DISPOSITIONS,
  type Disposition,
  type ReturnLine,
} from '../../../lib/api/returns.ts'
import type { DisposeDraft, DisposeDrafts } from '../utils/drafts.ts'
import { DISPOSITION_LABELS } from '../utils/format.ts'
import { ItemName, QuantityStepper, ROW, ScrollTable, TD, TH } from './shared.tsx'

/**
 * "What happens to it", line by line: how many, restocked / not restocked / missing, and where.
 * The locations are the store's own; leaving the first choice sends none, which means the main
 * warehouse. (Someone who may not read the inventory just has that choice.)
 */
export function DisposeTable({
  lines,
  drafts,
  limitOf,
  shop,
  onChange,
}: {
  lines: ReturnLine[]
  drafts: DisposeDrafts
  /** How many units of a line can still be chosen. */
  limitOf: (line: ReturnLine) => number
  shop: string | null
  onChange: (drafts: DisposeDrafts) => void
}) {
  const locations = useQuery({
    queryKey: ['stock-locations', shop ?? ''],
    queryFn: () => api.inventory.locations(shop),
    staleTime: 5 * 60_000,
    retry: false,
  })
  const places = [
    // Sends no location, which the API takes as the main warehouse.
    { value: '', label: 'Main warehouse' },
    ...(locations.data ?? [])
      .filter((location) => location.name?.trim().toLowerCase() !== 'main warehouse')
      .map((location) => ({
        value: String(location.id),
        label: location.name || `Location ${location.id}`,
      })),
  ]
  const change = (id: string, changes: Partial<DisposeDraft>) =>
    onChange({ ...drafts, [id]: { ...drafts[id], ...changes } })

  return (
    <ScrollTable>
      <thead>
        <tr>
          <th className={TH}>Item</th>
          <th className={`${TH} text-right`}>Qty</th>
          <th className={TH}>What happens to it</th>
          <th className={TH}>Location</th>
        </tr>
      </thead>
      <tbody>
        {lines
          .filter((line) => drafts[line.id])
          .map((line) => (
            <tr key={line.id} className={ROW}>
              <td className={TD}>
                <ItemName title={line.title} variant={line.variantTitle} sku={line.sku} />
              </td>
              <td className={`${TD} text-right tabular-nums`}>
                {/* One unit is just a number, as designed; more can be split. */}
                {limitOf(line) > 1 ? (
                  <QuantityStepper
                    label={line.title}
                    value={drafts[line.id].quantity}
                    max={limitOf(line)}
                    onChange={(quantity) => change(line.id, { quantity })}
                  />
                ) : (
                  drafts[line.id].quantity
                )}
              </td>
              <td className={`${TD} min-w-44`}>
                <SelectField
                  id={`dispose-${line.id}`}
                  label={`What happens to ${line.title}`}
                  hideLabel
                  compact
                  value={drafts[line.id].disposition}
                  options={DISPOSITIONS.map((value) => ({
                    value,
                    label: DISPOSITION_LABELS[value],
                  }))}
                  onChange={(value) =>
                    change(line.id, { disposition: value as Disposition })
                  }
                />
              </td>
              <td className={`${TD} min-w-44`}>
                <SelectField
                  id={`location-${line.id}`}
                  label={`Location for ${line.title}`}
                  hideLabel
                  compact
                  value={drafts[line.id].locationId}
                  options={places}
                  onChange={(locationId) => change(line.id, { locationId })}
                />
              </td>
            </tr>
          ))}
      </tbody>
    </ScrollTable>
  )
}
