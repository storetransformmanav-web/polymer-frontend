import { Badge } from '../../../components/ui/Badge.tsx'
import type { BadgeTone } from '../../../components/ui/badgeTones.ts'
import { PillSelect } from '../../../components/ui/PillSelect.tsx'
import { StatusSelect } from '../../../components/ui/StatusSelect.tsx'
import type { OrderListItem } from '../../../lib/api/endpoints.ts'
import { orderLabel } from '../utils/format.ts'
import {
  allowedStatuses,
  STATUS_FIELD_NAMES,
  statusChoices,
  type StatusField,
} from '../utils/statusChange.ts'

export type OnStatusChange = (
  order: OrderListItem,
  field: StatusField,
  value: string,
) => void

// One width, so the three status columns line up.
const WIDTH = 'w-[9.5rem]'

/**
 * A status of an order, in the list's rows and the details header. A dropdown when the backend allows changing it (`status_options`), else the
 * plain pill. Choosing a change only reports it: the page asks first.
 */
export function OrderStatusCell({
  order,
  field,
  label,
  tone,
  onChange,
  widthClass = WIDTH,
  productStyle = false,
}: {
  order: OrderListItem
  field: StatusField
  /** The status now, in words. */
  label: string
  tone: BadgeTone
  onChange?: OnStatusChange
  /** The pill's width; the default lines the list's columns up. */
  widthClass?: string
  /** Draw the dropdown exactly as a product's status in its page header (the shared `StatusSelect`). */
  productStyle?: boolean
}) {
  const allowed = onChange ? allowedStatuses(order, field) : []
  if (allowed.length === 0) {
    return (
      <Badge tone={tone} className={widthClass}>
        {label}
      </Badge>
    )
  }
  const name = `${STATUS_FIELD_NAMES[field]} of order ${orderLabel(order)}`
  const choices = statusChoices(order, field)
  // The current status, spelled as its option is.
  const value =
    choices.options.find((option) => option.value.toUpperCase() === choices.value)
      ?.value ?? choices.value
  if (productStyle) {
    return (
      <StatusSelect
        title={name}
        label={`${name}: ${label}`}
        menuLabel={name}
        widthClass={`${widthClass} px-3`}
        value={value}
        valueLabel={label}
        valueTone={tone}
        options={choices.options}
        onChange={(next) => onChange?.(order, field, next)}
      />
    )
  }
  return (
    <PillSelect
      label={`${name}: ${label}`}
      menuLabel={name}
      widthClass={widthClass}
      value={value}
      valueLabel={label}
      options={choices.options}
      note="Greyed: not available for this order"
      onChange={(next) => onChange?.(order, field, next)}
    />
  )
}
