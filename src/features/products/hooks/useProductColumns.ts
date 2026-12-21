import { useMemo } from 'react'
import { useColumnConfig } from '../../../hooks/useColumnConfig.ts'
import {
  DEFAULT_VISIBLE_PRODUCT_COLUMNS,
  PRODUCT_COLUMN_IDS,
  shownProductColumns,
} from '../utils/columns.ts'

// v6: the Orders column was added to the defaults.
// v5: "Last updated" and "Last updated by" replaced the created columns in the defaults, so an older saved choice is not kept.
const STORAGE_KEY = 'polymer-crm:product-columns:v6'

/**
 * Which columns the products table shows, and in what order — chosen in the Columns menu and
 * remembered on this browser (see `useColumnConfig`).
 */
export function useProductColumns() {
  const choice = useColumnConfig(
    STORAGE_KEY,
    PRODUCT_COLUMN_IDS,
    DEFAULT_VISIBLE_PRODUCT_COLUMNS,
  )
  const columns = useMemo(() => shownProductColumns(choice.config), [choice.config])
  return { ...choice, columns }
}
