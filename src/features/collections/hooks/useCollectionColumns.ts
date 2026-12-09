import { useColumnConfig } from '../../../hooks/useColumnConfig.ts'
import {
  COLLECTION_COLUMN_IDS,
  DEFAULT_VISIBLE_COLLECTION_COLUMNS,
} from '../utils/columns.ts'

const STORAGE_KEY = 'polymer-crm:collection-columns:v1'

/**
 * Which columns the collections table shows, and in what order — chosen in the Columns menu and
 * remembered on this browser (see `useColumnConfig`).
 */
export function useCollectionColumns() {
  return useColumnConfig(
    STORAGE_KEY,
    COLLECTION_COLUMN_IDS,
    DEFAULT_VISIBLE_COLLECTION_COLUMNS,
  )
}
