import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type {
  CollectionProduct,
  CollectionProductMove,
  CollectionProductSort,
} from '../../lib/api/endpoints.ts'
import { shopSelected } from './shopSlice.ts'

/**
 * The Collections list's search, filters, sort and page. Kept here rather than in the page's own
 * state so they survive anything that rebuilds the page (opening a collection, updating it and
 * coming back keeps exactly what was chosen). Emptied when the session ends, like every slice.
 */
export interface CollectionFilters {
  search: string
  type: '' | 'custom' | 'smart'
  sort: 'title' | 'products' | 'updated'
  order: 'asc' | 'desc'
  page: number
  pageSize: number
}

export const DEFAULT_COLLECTION_FILTERS: CollectionFilters = {
  search: '',
  type: '',
  // Newest first: sorted by the Updated column, descending.
  sort: 'updated',
  order: 'desc',
  page: 1,
  pageSize: 50,
}

/** The product table's own state on a collection's page. */
export interface CollectionProductsState {
  search: string
  sort: CollectionProductSort
  order: 'asc' | 'desc'
  page: number
  pageSize: number
  /** A product status (`active`, `draft`…), or '' for every status. */
  status: string
  /** A product type, or '' for every type. */
  productType: string
}

/** A collection's products dragged into a new order but not saved yet. */
export interface PendingOrder {
  /** The view they were dragged in. */
  table: CollectionProductsState
  /** That page's products, as they now stand on screen. */
  rows: CollectionProduct[]
  /** The moves to send, in the order they were made. */
  moves: CollectionProductMove[]
}

interface CollectionsState {
  filters: CollectionFilters
  /** Unsaved product orders, by collection. */
  pendingOrders: Record<string, PendingOrder>
}

const initialState: CollectionsState = {
  filters: DEFAULT_COLLECTION_FILTERS,
  pendingOrders: {},
}

const collectionsSlice = createSlice({
  name: 'collections',
  initialState,
  reducers: {
    /** Keeps a collection's unsaved order; `null` forgets it (saved or cancelled). */
    pendingOrderSet(
      state,
      action: PayloadAction<{ collectionId: string; value: PendingOrder | null }>,
    ) {
      const { collectionId, value } = action.payload
      if (value) state.pendingOrders[collectionId] = value
      else delete state.pendingOrders[collectionId]
    },
    /** Anything but an explicit page change goes back to page 1. */
    collectionFiltersChanged(state, action: PayloadAction<Partial<CollectionFilters>>) {
      const changes = action.payload
      state.filters = {
        ...state.filters,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      }
    },
    /** Clear All: the search and type go; the sort, order and page size stay. */
    collectionFiltersReset(state) {
      state.filters = {
        ...DEFAULT_COLLECTION_FILTERS,
        sort: state.filters.sort,
        order: state.filters.order,
        pageSize: state.filters.pageSize,
      }
    },
  },
  extraReducers: (builder) => {
    // Another store has other collections: start again from its first page.
    builder.addCase(shopSelected, (state) => {
      state.filters.page = 1
    })
  },
})

export const { collectionFiltersChanged, collectionFiltersReset, pendingOrderSet } =
  collectionsSlice.actions
export const collectionsReducer = collectionsSlice.reducer
