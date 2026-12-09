import type { CollectionListParams } from '../../../lib/api/endpoints.ts'

type CollectionSort = NonNullable<CollectionListParams['sort']>
import type { ColumnConfig as BaseColumnConfig } from '../../../lib/columnConfig.ts'

/**
 * The collections table's columns. **Collection** (the name) and **Actions** are fixed; every
 * other column is here, can be shown or hidden and put in any order from the Columns menu
 * (`components/ui/ColumnsMenu.tsx`). What each cell shows is the list answer's own field — nothing
 * about a collection is written in the app.
 */
export const COLLECTION_COLUMN_IDS = [
  'condition',
  'products',
  'store',
  'created_at',
  'created_by',
  'updated_at',
  'updated_by',
] as const

export type CollectionColumnId = (typeof COLLECTION_COLUMN_IDS)[number]

export type CollectionColumnConfig = BaseColumnConfig<CollectionColumnId>

export interface CollectionColumnDef {
  id: CollectionColumnId
  label: string
  /** Width in rem (the table is fixed-layout; the Collection name takes what is left). */
  width: number
  align: 'left' | 'center'
  /** The API sort this column's header applies, when it has one. */
  sort?: CollectionSort
}

const column = (
  id: CollectionColumnId,
  label: string,
  width: number,
  align: CollectionColumnDef['align'] = 'center',
  sort?: CollectionSort,
): [CollectionColumnId, CollectionColumnDef] => [id, { id, label, width, align, sort }]

export const COLLECTION_COLUMNS: Record<CollectionColumnId, CollectionColumnDef> =
  Object.fromEntries([
    column('condition', 'Condition', 20, 'left'),
    column('products', 'Products', 7, 'center', 'products'),
    column('store', 'Store', 10),
    column('created_at', 'Created at', 11),
    column('created_by', 'Created by', 13),
    column('updated_at', 'Updated at', 11, 'center', 'updated'),
    column('updated_by', 'Updated by', 13),
  ]) as Record<CollectionColumnId, CollectionColumnDef>

/** Shown to begin with, in this order: Collection, then these, then Actions. */
export const DEFAULT_VISIBLE_COLLECTION_COLUMNS: CollectionColumnId[] = [
  'condition',
  'products',
  'store',
  'updated_at',
  'updated_by',
]

/** Width of the fixed columns, in rem: the least the Collection name gets, and Actions. */
export const COLLECTION_FIXED_COLUMNS_REM = 16 + 7

/**
 * The columns to draw, in order. The Store column is only drawn when several stores are listed
 * (All shops): with one store chosen it would repeat the same name on every row.
 */
export function shownCollectionColumns(
  config: CollectionColumnConfig,
  showStore: boolean,
): CollectionColumnDef[] {
  return config.order
    .filter((id) => config.visible.includes(id) && (id !== 'store' || showStore))
    .map((id) => COLLECTION_COLUMNS[id])
}

/** The table's least width in rem: the fixed columns and the shown ones. */
export function collectionTableMinWidthRem(columns: CollectionColumnDef[]): number {
  return (
    COLLECTION_FIXED_COLUMNS_REM +
    columns.reduce((total, shown) => total + shown.width, 0)
  )
}
