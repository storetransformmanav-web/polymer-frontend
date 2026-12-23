import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
  type ThunkAction,
  type UnknownAction,
} from '@reduxjs/toolkit'
import { toUserMessage } from '../../lib/api/ApiError.ts'
import {
  api,
  type OrderDetail,
  type OrderFinancialStatusFilter,
  type OrderFulfillmentStatus,
  type OrderListParams,
  type OrderListResponse,
  type OrderSort,
  type OrderStatusFilter,
  type OrderStatusPatch,
} from '../../lib/api/endpoints.ts'
import { RANGE_PRESETS } from '../../components/ui/dateRange.ts'
import { sessionCleared } from './authSlice.ts'
import { ALL_SHOPS, shopSelected } from './shopSlice.ts'
import { storeTimeToIso } from '../../lib/storeTime.ts'
import { safeAssign } from '../../lib/safeObject.ts'

/**
 * Orders list, cached the same way as products and customers (see productsSlice.ts):
 * every page is kept by its exact query so revisits are instant, cached data is shown
 * first and refreshed in the background once stale, the previous results stay on screen
 * while a new query loads, and the next page is prefetched. Server data held in Redux on
 * purpose — see "Backend API" in CLAUDE.md.
 */

export const ORDERS_STALE_MS = 30_000

export interface OrderFilters {
  /** Order number, customer name, email, SKU or product title. */
  search: string
  /** The store picked in the top bar ('' = all). Set by `shopSelected`, not by this page's toolbar. */
  shop: string
  /** Open, archived or cancelled ('' = every order). */
  orderStatus: OrderStatusFilter | ''
  financial: OrderFinancialStatusFilter | ''
  /** The tab strip: '' = every order. */
  fulfillment: OrderFulfillmentStatus | ''
  /** The sales channel: a `source` from `GET /orders/channels` ('' = all). */
  source: string
  /** Payment gateway, e.g. shopify_payments. */
  gateway: string
  tag: string
  /** Only orders containing this product (its CRM id); set by a link from Analytics, '' = any. */
  productId: string
  cancelled: '' | 'yes' | 'no'
  /** Whole days (`YYYY-MM-DD`) from the date-range picker, or ''. */
  from: string
  to: string
  sort: OrderSort
  order: 'asc' | 'desc'
  page: number
  pageSize: number
}

/** The date range the page starts on (and "Clear All" returns to): the last 30 days. */
function defaultDateRange(): { from: string; to: string } {
  const preset = RANGE_PRESETS.find((item) => item.label === 'Last 30 Days')
  return preset ? preset.range(new Date()) : { from: '', to: '' }
}

export const DEFAULT_ORDER_FILTERS: OrderFilters = {
  search: '',
  shop: '',
  orderStatus: '',
  financial: '',
  fulfillment: '',
  source: '',
  gateway: '',
  tag: '',
  productId: '',
  cancelled: '',
  ...defaultDateRange(),
  sort: 'created_at',
  order: 'desc',
  page: 1,
  pageSize: 25,
}

/** A whole day on the store's clock → the ISO timestamp the API wants, or undefined. */
function dayBoundary(day: string, time: '00:00:00' | '23:59:59'): string | undefined {
  if (!day) return undefined
  return storeTimeToIso(day, time)
}

/** Filters → the query parameters the API understands (empty ones omitted). */
export function toOrderParams(filters: OrderFilters): OrderListParams {
  const params: OrderListParams = {
    sort: filters.sort,
    order: filters.order,
    page: filters.page,
    page_size: filters.pageSize,
  }

  const search = filters.search.trim()
  if (search) params.search = search
  if (filters.shop) params.shop = filters.shop
  if (filters.orderStatus) params.order_status = filters.orderStatus
  if (filters.financial) params.financial_status = filters.financial
  if (filters.fulfillment) params.fulfillment_status = filters.fulfillment
  if (filters.source) params.source = filters.source
  if (filters.gateway) params.gateway = filters.gateway
  if (filters.tag) params.tag = filters.tag
  if (filters.productId) params.product_id = filters.productId
  if (filters.cancelled) params.cancelled = filters.cancelled === 'yes'

  const from = dayBoundary(filters.from, '00:00:00')
  if (from) params.from = from
  const to = dayBoundary(filters.to, '23:59:59')
  if (to) params.to = to

  return params
}

/** Cache key: two filter sets that produce the same request share one entry. */
export function ordersCacheKey(filters: OrderFilters): string {
  return JSON.stringify(toOrderParams(filters))
}

/**
 * The status filters of a query. Rows read for other statuses are never left on screen while the
 * new ones load: they would look like the answer to the status just chosen.
 */
export function orderStatusesKey(filters: OrderFilters): string {
  const { orderStatus, financial, fulfillment, cancelled } = filters
  return [orderStatus, financial, fulfillment, cancelled].join('|')
}

/** Remembers the results to keep on screen, and the statuses they were read for. */
function keepOnScreen(
  state: OrdersState,
  data: OrderListResponse,
  filters: OrderFilters,
) {
  state.lastData = data
  state.lastStatuses = orderStatusesKey(filters)
}

/** True when any narrowing filter (not sort/paging) is applied. */
export function hasActiveOrderFilters(filters: OrderFilters): boolean {
  const defaultRange = defaultDateRange()
  return (
    filters.search.trim() !== '' ||
    filters.orderStatus !== '' ||
    filters.financial !== '' ||
    filters.fulfillment !== '' ||
    filters.source !== '' ||
    filters.gateway !== '' ||
    filters.tag !== '' ||
    filters.productId !== '' ||
    filters.cancelled !== '' ||
    // The last 30 days is the starting range, so it isn't a narrowing filter.
    filters.from !== defaultRange.from ||
    filters.to !== defaultRange.to
  )
}

export interface OrdersEntry {
  data: OrderListResponse | null
  error: string | null
  isFetching: boolean
  fetchedAt: number | null
}

export interface OrdersFacets {
  tags: string[]
  gateways: string[]
}

export interface OrderDetailsEntry {
  data: OrderDetail | null
  error: string | null
  isFetching: boolean
  fetchedAt: number | null
}

/** Cache key of one order's details: the store (when known) and the order number. */
export function orderDetailsKey(ref: string, shop?: string | null): string {
  return `${shop ?? ''}|${ref}`
}

/** An opened order, shown as a tab above the list/details (like the products' tabs). */
export interface OrderTab {
  /** `orderDetailsKey(ref, shop)` — what identifies the tab. */
  id: string
  /** The order number (or id) as it goes in the address. */
  ref: string
  /** The order's store key, when known. */
  shop: string | null
  /** What the tab says: the order number. */
  label: string
  /** Hover text: who the order is for. */
  title: string | null
}

/** Most orders kept open as tabs; opening one more drops the oldest. */
const MAX_TABS = 10

export interface OrdersState {
  filters: OrderFilters
  entries: Record<string, OrdersEntry>
  /** The most recent results shown, kept on screen while the next query loads. */
  lastData: OrderListResponse | null
  /** `orderStatusesKey` of the query `lastData` answered. */
  lastStatuses?: string
  /** Distinct values seen so far — the API has no "list options" endpoint. */
  facets: OrdersFacets
  /** Order details, cached by `orderDetailsKey`. */
  details: Record<string, OrderDetailsEntry>
  /** Opened orders, shown as tabs above the list/details (oldest first). */
  tabs: OrderTab[]
  /**
   * The starting date range (the last 30 days) was lifted because a search began, so an order
   * older than that can be found; it comes back when the search is cleared.
   */
  rangeSuspended?: boolean
}

type OrdersRootState = { orders: OrdersState }

const initialState: OrdersState = {
  filters: DEFAULT_ORDER_FILTERS,
  entries: {},
  lastData: null,
  facets: { tags: [], gateways: [] },
  details: {},
  tabs: [],
  rangeSuspended: false,
}

interface FetchArg {
  filters: OrderFilters
  /** Refetch even if the cached page is still fresh. */
  force?: boolean
}

export const fetchOrders = createAsyncThunk<
  { data: OrderListResponse; fetchedAt: number },
  FetchArg,
  { state: OrdersRootState; rejectValue: string }
>(
  'orders/fetch',
  async ({ filters }, { rejectWithValue }) => {
    try {
      return {
        data: await api.orders.list(toOrderParams(filters)),
        fetchedAt: Date.now(),
      }
    } catch (error) {
      return rejectWithValue(toUserMessage(error))
    }
  },
  {
    // Skip if the same page is already in flight, or cached and still fresh.
    condition: ({ filters, force }, { getState }) => {
      const entry = getState().orders.entries[ordersCacheKey(filters)]
      if (entry?.isFetching) return false
      const isFresh =
        entry?.data != null &&
        entry.fetchedAt !== null &&
        Date.now() - entry.fetchedAt < ORDERS_STALE_MS
      return force || !isFresh
    },
  },
)

interface FetchDetailsArg {
  /** The order number (17516) — or the order's id. */
  ref: string
  /** The order's store key, when known. */
  shop?: string | null
  force?: boolean
}

export const fetchOrderDetails = createAsyncThunk<
  { data: OrderDetail; fetchedAt: number },
  FetchDetailsArg,
  { state: OrdersRootState; rejectValue: string }
>(
  'orders/fetchDetails',
  async ({ ref, shop }, { rejectWithValue }) => {
    try {
      return { data: await api.orders.details(ref, shop), fetchedAt: Date.now() }
    } catch (error) {
      return rejectWithValue(toUserMessage(error))
    }
  },
  {
    condition: ({ ref, shop, force }, { getState }) => {
      const entry = getState().orders.details[orderDetailsKey(ref, shop)]
      if (entry?.isFetching) return false
      const isFresh =
        entry?.data != null &&
        entry.fetchedAt !== null &&
        Date.now() - entry.fetchedAt < ORDERS_STALE_MS
      return force || !isFresh
    },
  },
)

function addSorted(list: string[], values: (string | null | undefined)[]) {
  let changed = false
  for (const value of values) {
    if (value && !list.includes(value)) {
      list.push(value)
      changed = true
    }
  }
  if (changed) list.sort((a, b) => a.localeCompare(b))
}

const ordersSlice = createSlice({
  name: 'orders',
  initialState,
  reducers: {
    /**
     * Applies filter/sort/paging changes. Anything other than an explicit
     * page change sends the user back to page 1.
     */
    filtersChanged(state, action: PayloadAction<Partial<OrderFilters>>) {
      const next = { ...state.filters, ...action.payload }
      if (!('page' in action.payload)) next.page = 1

      // A search looks through every date: the starting "last 30 days" would hide any older
      // order, so it is lifted while a search is typed and put back when it is cleared. A range
      // the person chose themselves is never touched.
      const rangeChosen = 'from' in action.payload || 'to' in action.payload
      if (rangeChosen) {
        state.rangeSuspended = false
      } else if ('search' in action.payload) {
        const before = state.filters.search.trim() !== ''
        const after = next.search.trim() !== ''
        const start = defaultDateRange()
        if (after && !before && next.from === start.from && next.to === start.to) {
          next.from = ''
          next.to = ''
          state.rangeSuspended = true
        } else if (!after && before && state.rangeSuspended) {
          next.from = start.from
          next.to = start.to
          state.rangeSuspended = false
        }
      }
      state.filters = next

      // Cached already? Show it in the same render — no empty flash.
      const cached = state.entries[ordersCacheKey(next)]?.data
      if (cached) keepOnScreen(state, cached, next)
    },
    /** "Clear all": drops every narrowing filter, keeps sort and page size. */
    filtersReset(state) {
      // The top-bar store isn't one of this page's filters, so it survives "Clear all".
      const { sort, order, pageSize, shop } = state.filters
      state.rangeSuspended = false
      state.filters = {
        ...DEFAULT_ORDER_FILTERS,
        ...defaultDateRange(),
        sort,
        order,
        pageSize,
        shop,
      }
      const cached = state.entries[ordersCacheKey(state.filters)]?.data
      if (cached) keepOnScreen(state, cached, state.filters)
    },
    /** Opens (or refreshes the label of) an order tab; existing tabs keep their place. */
    tabOpened(
      state,
      action: PayloadAction<{
        ref: string
        shop?: string | null
        label?: string
        title?: string | null
      }>,
    ) {
      const { ref, shop = null, label = ref, title = null } = action.payload
      const id = orderDetailsKey(ref, shop)
      const existing = state.tabs.find((tab) => tab.id === id)
      if (existing) {
        if (label !== ref) existing.label = label
        existing.title ??= title
        return
      }
      state.tabs.push({ id, ref, shop, label, title })
      if (state.tabs.length > MAX_TABS) state.tabs.shift()
    },
    tabClosed(state, action: PayloadAction<string>) {
      state.tabs = state.tabs.filter((tab) => tab.id !== action.payload)
    },
    tabsCleared(state) {
      state.tabs = []
    },
    /** An order's statuses changed: patch every cached copy, and mark its details stale. */
    orderRowPatched(
      state,
      action: PayloadAction<{ id: string; patch: OrderStatusPatch }>,
    ) {
      const { id, patch } = action.payload
      const lists = [state.lastData, ...Object.values(state.entries).map((e) => e.data)]
      for (const list of lists) {
        const row = list?.items.find((item) => item.id === id)
        if (row) safeAssign(row, patch)
      }
      for (const entry of Object.values(state.details)) {
        if (entry.data?.id === id) {
          safeAssign(entry.data, patch)
          entry.fetchedAt = 0
        }
      }
    },
  },
  extraReducers: (builder) => {
    builder
      // Leaving the session (logout / expired token) drops every cached page.
      .addCase(sessionCleared, () => initialState)
      // The top-bar store changed: query that store (from page 1), showing it at once if cached.
      .addCase(shopSelected, (state, action) => {
        const next = {
          ...state.filters,
          shop: action.payload === ALL_SHOPS ? '' : action.payload,
          page: 1,
        }
        state.filters = next
        const cached = state.entries[ordersCacheKey(next)]?.data
        if (cached) keepOnScreen(state, cached, next)
      })
      .addCase(fetchOrders.pending, (state, action) => {
        const key = ordersCacheKey(action.meta.arg.filters)
        const entry = state.entries[key]
        state.entries[key] = {
          data: entry?.data ?? null,
          fetchedAt: entry?.fetchedAt ?? null,
          error: null,
          isFetching: true,
        }
      })
      .addCase(fetchOrders.fulfilled, (state, action) => {
        const key = ordersCacheKey(action.meta.arg.filters)
        const { data, fetchedAt } = action.payload
        state.entries[key] = { data, fetchedAt, error: null, isFetching: false }

        if (key === ordersCacheKey(state.filters)) {
          keepOnScreen(state, data, action.meta.arg.filters)
        }
        addSorted(
          state.facets.tags,
          data.items.flatMap((item) => item.tags),
        )
        addSorted(
          state.facets.gateways,
          data.items.flatMap((item) => item.payment_gateway_names),
        )
      })
      .addCase(fetchOrderDetails.pending, (state, action) => {
        const key = orderDetailsKey(action.meta.arg.ref, action.meta.arg.shop)
        const entry = state.details[key]
        state.details[key] = {
          data: entry?.data ?? null,
          fetchedAt: entry?.fetchedAt ?? null,
          error: null,
          isFetching: true,
        }
      })
      .addCase(fetchOrderDetails.fulfilled, (state, action) => {
        const key = orderDetailsKey(action.meta.arg.ref, action.meta.arg.shop)
        const { data, fetchedAt } = action.payload
        // A tab opened from a bare URL gets its label and hover text once the order loads.
        const tab = state.tabs.find((candidate) => candidate.id === key)
        if (tab) {
          tab.label = data.order_number != null ? String(data.order_number) : tab.ref
          tab.title = data.customer?.full_name?.trim() || data.customer?.email || null
        }
        state.details[key] = { data, fetchedAt, error: null, isFetching: false }
      })
      .addCase(fetchOrderDetails.rejected, (state, action) => {
        if (action.meta.condition) return
        const key = orderDetailsKey(action.meta.arg.ref, action.meta.arg.shop)
        const entry = state.details[key]
        state.details[key] = {
          data: entry?.data ?? null,
          fetchedAt: entry?.fetchedAt ?? null,
          error: action.payload ?? 'Something went wrong. Please try again.',
          isFetching: false,
        }
      })
      .addCase(fetchOrders.rejected, (state, action) => {
        if (action.meta.condition) return
        const key = ordersCacheKey(action.meta.arg.filters)
        const entry = state.entries[key]
        state.entries[key] = {
          data: entry?.data ?? null,
          fetchedAt: entry?.fetchedAt ?? null,
          error: action.payload ?? 'Something went wrong. Please try again.',
          isFetching: false,
        }
      })
  },
})

export const {
  filtersChanged: orderFiltersChanged,
  filtersReset: orderFiltersReset,
  tabOpened: orderTabOpened,
  tabClosed: orderTabClosed,
  tabsCleared: orderTabsCleared,
  orderRowPatched,
} = ordersSlice.actions
export const ordersReducer = ordersSlice.reducer

/** Warms the cache for whatever filters are currently set (e.g. on app load). */
export const prefetchOrders =
  (): ThunkAction<void, OrdersRootState, unknown, UnknownAction> =>
  (dispatch, getState) => {
    void dispatch(fetchOrders({ filters: getState().orders.filters }))
  }
