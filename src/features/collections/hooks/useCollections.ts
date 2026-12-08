import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ALL_SHOPS, shopLabel, shopValue } from '../../../app/store/shopSlice.ts'
import { useShops } from '../../../hooks/useShops.ts'
import { ApiError, toUserMessage } from '../../../lib/api/ApiError.ts'
import { isShownMetafield } from '../utils/metafieldDraft.ts'
import { placeInCollection, withMoved } from '../utils/reorder.ts'
import {
  api,
  type CollectionCreateBody,
  type CollectionDetail,
  type CollectionListParams,
  type CollectionListResponse,
  type CollectionProductSort,
  type CollectionProductsParams,
  type CollectionProductsResponse,
  type CollectionRules,
  type CollectionUpdateBody,
  type MetafieldDefinitionBody,
} from '../../../lib/api/endpoints.ts'
import { useShopSettled } from '../../../hooks/useShopSettled.ts'

const STALE_MS = 30_000

/** Every cached collection read starts with this (a write marks them all stale). */
export const ROOT = 'collections'

/** The list's filters (local to the page). */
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

/**
 * The store the page works on. The list follows the top-bar dropdown (`shop`, or every store with
 * "All shops"); a new collection needs exactly one store — the one picked, else the first
 * connected one.
 */
export function useCollectionShop() {
  const { shops, selected, status } = useShops()
  return useMemo(() => {
    const live = shops.filter((shop) => shop.connected && shop.is_active)
    const usable = live.length > 0 ? live : shops
    const chosen =
      selected !== ALL_SHOPS
        ? usable.find((shop) => shopValue(shop) === selected)
        : undefined
    const createIn = chosen ?? usable[0]
    return {
      /** Sent as `shop` on the list: '' means every store. */
      listShop: selected !== ALL_SHOPS ? selected : '',
      /** The store a new collection is made in. */
      createShop: createIn ? shopValue(createIn) : '',
      createShopName: createIn ? shopLabel(createIn) : '',
      status,
    }
  }, [shops, selected, status])
}

/** `GET /collections`: one page, searched, filtered and sorted by the backend. */
export function useCollections(shop: string) {
  const [filters, setFiltersState] = useState(DEFAULT_COLLECTION_FILTERS)
  const storeKnown = useShopSettled()
  const params: CollectionListParams = {
    sort: filters.sort,
    order: filters.order,
    page: filters.page,
    page_size: filters.pageSize,
    ...(filters.search.trim() ? { search: filters.search.trim() } : {}),
    ...(filters.type ? { type: filters.type } : {}),
    ...(shop ? { shop } : {}),
  }
  const query = useQuery({
    queryKey: [ROOT, 'list', params],
    queryFn: () => api.collections.list(params),
    enabled: storeKnown,
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
  })
  return {
    filters,
    data: query.data ?? null,
    items: query.data?.items ?? [],
    isPending: query.isPending,
    isFetching: query.isFetching,
    isShowingPrevious: query.isPlaceholderData,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    hasFilters: filters.search.trim() !== '' || filters.type !== '',
    retry: () => void query.refetch(),
    /** Anything but an explicit page change goes back to page 1. */
    setFilters: (changes: Partial<CollectionFilters>) =>
      setFiltersState((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
    resetFilters: () =>
      setFiltersState((current) => ({
        ...DEFAULT_COLLECTION_FILTERS,
        sort: current.sort,
        order: current.order,
        pageSize: current.pageSize,
      })),
  }
}

/** `GET /collections/rule-options`: loaded once and kept (it rarely changes). */
export function useCollectionRuleOptions(enabled = true) {
  const query = useQuery({
    queryKey: [ROOT, 'rule-options'],
    queryFn: () => api.collections.ruleOptions(),
    staleTime: 60 * 60_000,
    gcTime: 60 * 60_000,
    enabled,
  })
  return {
    options: query.data ?? null,
    columns: query.data?.columns ?? [],
    isPending: query.isPending,
    error: query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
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

/** A collection's Products tab: 36 to 96 a page, in steps of 12 (the API's most is 100). */
export const COLLECTION_PRODUCT_PAGE_SIZES = [36, 48, 60, 72, 84, 96] as const

export const DEFAULT_PRODUCTS_STATE: CollectionProductsState = {
  search: '',
  sort: 'position',
  order: 'asc',
  page: 1,
  pageSize: COLLECTION_PRODUCT_PAGE_SIZES[0],
  status: '',
  productType: '',
}

const detailKey = (id: string) => [ROOT, 'detail', id] as const

/**
 * A page shown in another order or narrowed down (sorted by name, filtered, searched) with one
 * product moved from row `from` to row `to`: the rows keep the places in the whole collection they
 * had between them, handed out again in the new order.
 */
function withMovedByPlace<Item extends { position?: number | null }>(
  items: readonly Item[],
  from: number,
  to: number,
): Item[] {
  const places = items.map((item) => item.position)
  const next = [...items]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next.map((item, index) => ({ ...item, position: places[index] }))
}

/**
 * One collection (`GET /collections/{id}`, its first page of products included) and the page of
 * products the table shows. The first page with the default sort comes with the details; any other
 * page, search or sort asks the lighter `GET /collections/{id}/products`.
 */
export function useCollectionDetails(id: string, shop: string) {
  const [table, setTableState] = useState(DEFAULT_PRODUCTS_STATE)
  const details = useQuery({
    queryKey: [...detailKey(id), shop],
    queryFn: () =>
      api.collections.detail(id, {
        page: 1,
        page_size: DEFAULT_PRODUCTS_STATE.pageSize,
        ...(shop ? { shop } : {}),
      }),
    staleTime: STALE_MS,
    enabled: id !== '',
  })

  // The answer to a save or a refresh is a collection holding a page of the backend's own size:
  // when that isn't the size on screen, the page is asked for with the products call instead.
  const heldSize = details.data?.products_page?.page_size
  const filtered = table.status !== '' || table.productType !== ''
  const isFirstPage =
    !filtered &&
    (heldSize === undefined || heldSize === table.pageSize) &&
    table.page === 1 &&
    table.search.trim() === '' &&
    table.sort === DEFAULT_PRODUCTS_STATE.sort &&
    table.order === DEFAULT_PRODUCTS_STATE.order &&
    table.pageSize === DEFAULT_PRODUCTS_STATE.pageSize
  const params: CollectionProductsParams = {
    page: table.page,
    page_size: table.pageSize,
    sort: table.sort,
    order: table.order,
    ...(table.search.trim() ? { search: table.search.trim() } : {}),
    ...(table.status ? { status: table.status } : {}),
    ...(table.productType ? { product_type: table.productType } : {}),
    ...(shop ? { shop } : {}),
  }
  const products = useQuery({
    queryKey: [...detailKey(id), 'products', params],
    // The status and type filters are documented on the details call (`GET /collections/{id}`),
    // so a filtered page is read from it; any other page uses the lighter products call.
    queryFn: async (): Promise<CollectionProductsResponse> => {
      if (!filtered) return api.collections.products(id, params)
      const answer = await api.collections.detail(id, params)
      return {
        items: answer.products,
        page: answer.products_page?.page ?? table.page,
        page_size: answer.products_page?.page_size ?? table.pageSize,
        total: answer.products_page?.total ?? answer.products.length,
        total_pages: answer.products_page?.total_pages ?? 1,
        has_next: answer.products_page?.has_next,
        sort: answer.products_page?.sort,
      }
    },
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
    enabled: id !== '' && !isFirstPage,
  })

  // Dragging: one move at a time (the next one is ignored until Shopify has answered).
  const queryClient = useQueryClient()
  const moving = useRef(false)
  const move = useMutation({
    mutationFn: (request: {
      product: string
      position: number
      page: number
      pageSize: number
      shop: string
    }) =>
      api.collections.reorder(
        id,
        [{ product: request.product, position: request.position }],
        {
          page: request.page,
          page_size: request.pageSize,
          ...(request.shop ? { shop: request.shop } : {}),
        },
      ),
  })
  const reread = useMutation({
    mutationFn: (store: string) => api.collections.refresh(id, store || null),
    onSuccess: (result) => {
      queryClient.setQueryData([...detailKey(id), shop], result.collection)
      void queryClient.invalidateQueries({ queryKey: [...detailKey(id), 'products'] })
      void queryClient.invalidateQueries({ queryKey: [ROOT, 'list'] })
    },
  })

  const collection = details.data ?? null
  const fromDetails = collection
    ? {
        items: collection.products,
        page: collection.products_page?.page ?? 1,
        page_size: collection.products_page?.page_size ?? table.pageSize,
        total: collection.products_page?.total ?? collection.products_count ?? 0,
        total_pages: collection.products_page?.total_pages ?? 1,
      }
    : null
  const page = isFirstPage ? fromDetails : (products.data ?? null)

  // Products are only moved while the collection's saved product order is Manually.
  const isManualOrder = collection?.sort_order?.toUpperCase() === 'MANUAL'
  // The page shows the collection's own order, unsearched and unfiltered: a row's place in the
  // whole collection is worked out from the page and the row.
  const collectionView =
    table.sort === 'position' &&
    table.order === 'asc' &&
    table.search.trim() === '' &&
    !filtered
  // Any other view (another sort or order, a search, a status or type filter): each row's place
  // comes from the product's own `position`, so dragging works there too while every row has one.
  const positionsKnown = (page?.items ?? []).every(
    (item) => typeof item.position === 'number',
  )
  const inCollectionOrder = collectionView || positionsKnown
  const pageIsCurrent = isFirstPage
    ? !details.isPending
    : !products.isPlaceholderData && !products.isFetching && Boolean(products.data)

  /**
   * Moves the product at row `from` of the page shown to row `to`: the screen changes at once,
   * then shows the backend's answer, and resolves with its message. A refusal (or no answer)
   * puts the rows back, reads the collection again and throws. Null when nothing was sent.
   */
  async function moveProduct(from: number, to: number): Promise<string | null> {
    const items = page?.items ?? []
    if (!page || !isManualOrder || !inCollectionOrder || !pageIsCurrent) return null
    if (moving.current) return null
    if (from === to || !items[from] || !items[to]) return null
    moving.current = true
    const shown = page.page
    const size = page.page_size
    const detailsKey = [...detailKey(id), shop]
    const productsKey = [...detailKey(id), 'products', params]
    const shownKey = isFirstPage ? detailsKey : productsKey
    // In any other view the product takes the place in the whole collection of the one it is
    // dropped on.
    const target = collectionView
      ? placeInCollection(shown, size, to)
      : items[to].position
    if (typeof target !== 'number') return null
    try {
      await queryClient.cancelQueries({ queryKey: detailKey(id) })
      const before = queryClient.getQueryData(shownKey)
      const reordered = collectionView
        ? withMoved(items, from, to, shown, size)
        : withMovedByPlace(items, from, to)
      queryClient.setQueryData(shownKey, (current: object | undefined) =>
        current
          ? { ...current, [isFirstPage ? 'products' : 'items']: reordered }
          : current,
      )
      try {
        const result = await move.mutateAsync({
          product: items[from].id,
          position: target,
          page: shown,
          pageSize: size,
          shop: collection?.shop?.key ?? shop,
        })
        const answer = result.collection
        if (!collectionView) {
          // The answer holds a page of the whole collection in its own order, not of this view.
          // Sorted by anything but the collection's order the move would be invisible, so the
          // table switches to Collection order (keeping the search and filters), on the page the
          // product is now on when nothing narrows the list; then everything is read again.
          if (table.sort !== 'position' || table.order !== 'asc') {
            const narrowed = filtered || table.search.trim() !== ''
            setTableState((current) => ({
              ...current,
              sort: 'position',
              order: 'asc',
              page: narrowed ? 1 : Math.max(1, Math.ceil(target / current.pageSize)),
            }))
          }
          void queryClient.invalidateQueries({ queryKey: detailKey(id) })
          void queryClient.invalidateQueries({ queryKey: [ROOT, 'list'] })
          return result.message
        }
        if (isFirstPage) {
          queryClient.setQueryData(detailsKey, answer)
        } else {
          queryClient.setQueryData(productsKey, {
            items: answer.products,
            page: shown,
            page_size: size,
            total: answer.products_page?.total ?? page.total,
            total_pages: answer.products_page?.total_pages ?? page.total_pages,
          })
          // The first page's copy keeps its own products; the rest (the order) is the answer's.
          queryClient.setQueryData<CollectionDetail>(detailsKey, (current) =>
            current
              ? {
                  ...answer,
                  products: current.products,
                  products_page: current.products_page,
                }
              : current,
          )
        }
        // Other pages may have changed: they are read again when next shown.
        const kept = JSON.stringify(shownKey)
        void queryClient.invalidateQueries({
          queryKey: [...detailKey(id), 'products'],
          refetchType: 'none',
          predicate: (query) => JSON.stringify(query.queryKey) !== kept,
        })
        void queryClient.invalidateQueries({ queryKey: [ROOT, 'list'] })
        return result.message
      } catch (error) {
        queryClient.setQueryData(shownKey, before)
        // Shopify may still be applying a move (409), or the page is out of date: read it again.
        void queryClient.invalidateQueries({ queryKey: detailKey(id) })
        throw error
      }
    } finally {
      moving.current = false
    }
  }

  return {
    // Stays on while a move saves (the handle keeps the keyboard); `moveProduct` ignores
    // another drop until the answer is in.
    canDrag: isManualOrder && inCollectionOrder && pageIsCurrent && !reread.isPending,
    inCollectionOrder,
    isMoving: move.isPending,
    moveProduct,
    /** Reads the collection and its order from Shopify again (Shopify is not changed). */
    refreshFromShopify: async () =>
      (await reread.mutateAsync(collection?.shop?.key ?? shop)).message,
    isRefreshing: reread.isPending,
    collection,
    isPending: details.isPending,
    isFetching: details.isFetching,
    error: details.isError && !details.data ? toUserMessage(details.error) : null,
    retry: () => void details.refetch(),
    table,
    /** Products per status and the product types, for the whole collection (the dropdowns). */
    statusCounts: collection?.products_page?.status_counts ?? null,
    productTypes: collection?.products_page?.product_types ?? [],
    products: page?.items ?? [],
    productsPage: page,
    productsPending: isFirstPage ? details.isPending : products.isPending,
    productsFetching: isFirstPage ? false : products.isFetching,
    /**
     * Draw the ghost rows: nothing to show yet, or another page / search / sort / filter is being
     * read (the previous page's rows would otherwise stand in for it).
     */
    productsLoading: isFirstPage
      ? details.isPending
      : products.isPending || (products.isPlaceholderData && products.isFetching),
    productsError:
      !isFirstPage && products.isError && !products.data
        ? toUserMessage(products.error)
        : null,
    retryProducts: () => void products.refetch(),
    setTable: (changes: Partial<CollectionProductsState>) =>
      setTableState((current) => ({
        ...current,
        ...changes,
        page: 'page' in changes ? (changes.page ?? 1) : 1,
      })),
  }
}

/** Puts a collection's answer (from a create, an update or a refresh) in the cache at once. */
function useStoreCollection() {
  const queryClient = useQueryClient()
  return (collection: CollectionDetail, shop: string) => {
    for (const ref of [collection.id, collection.handle]) {
      queryClient.setQueryData([...detailKey(ref), shop], collection)
      // A page opened under "All shops" reads under another store key: it gets the answer too.
      queryClient.setQueriesData<CollectionDetail>(
        { queryKey: detailKey(ref), predicate: (query) => query.queryKey.length === 4 },
        (current) => (current ? collection : current),
      )
    }
    void queryClient.invalidateQueries({ queryKey: [ROOT, 'list'] })
    void queryClient.invalidateQueries({
      queryKey: [...detailKey(collection.id), 'products'],
    })
  }
}

/** `POST /collections`. Never retried (a repeat would make the collection twice). */
export function useCreateCollection() {
  const store = useStoreCollection()
  const mutation = useMutation({
    mutationFn: (body: CollectionCreateBody) => api.collections.create(body),
    onSuccess: (result, body) => store(result.collection, body.shop),
  })
  return { create: mutation.mutateAsync, isCreating: mutation.isPending }
}

/** `PUT /collections/{id}`: only the changed fields. The answer replaces the page's data. */
export function useUpdateCollection(id: string, shop: string) {
  const store = useStoreCollection()
  const mutation = useMutation({
    mutationFn: (body: CollectionUpdateBody) =>
      api.collections.update(id, body, shop || null),
    onSuccess: (result) => store(result.collection, shop),
  })
  return { update: mutation.mutateAsync, isUpdating: mutation.isPending }
}

/** `POST /collections/{id}/refresh`: re-reads it from Shopify; the answer replaces the page's data. */
export function useRefreshCollection(id: string, shop: string) {
  const store = useStoreCollection()
  const mutation = useMutation({
    mutationFn: () => api.collections.refresh(id, shop || null),
    onSuccess: (result) => store(result.collection, shop),
  })
  return {
    refresh: mutation.mutateAsync,
    isRefreshing: mutation.isPending,
    error: mutation.isError ? toUserMessage(mutation.error) : null,
    clearError: mutation.reset,
  }
}

/**
 * The store's products for picking (`GET /products?search=&shop=`), asked only once something is
 * typed. Used to add products to a manual collection.
 */
export function usePickProducts(
  shop: string,
  search: string,
  page: number,
  /** List every product of the store (A–Z) even before anything is typed. */
  listAll = false,
  enabled = true,
) {
  const text = search.trim()
  const active = enabled && (listAll || text !== '')
  const query = useQuery({
    queryKey: [ROOT, 'pick-products', shop, text, page, listAll],
    queryFn: () =>
      api.products.list({
        ...(text ? { search: text } : {}),
        ...(listAll ? { sort: 'title', order: 'asc' as const } : {}),
        page,
        page_size: 10,
        ...(shop ? { shop } : {}),
      }),
    enabled: active,
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
  })
  return {
    items: active ? (query.data?.items ?? []) : [],
    total: active ? (query.data?.total ?? 0) : 0,
    totalPages: query.data?.total_pages ?? 1,
    isFetching: query.isFetching,
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

/**
 * The products that match a set of conditions (the Smart collection's "Matching products"): asked of
 * the backend (`POST /collections/rules/preview`) once the conditions are complete and the person has
 * stopped changing them for a moment. Nothing is asked while `rules` is null (incomplete conditions).
 * The previous page of products stays on screen while the next one loads.
 */
export function useRulePreview(
  shop: string,
  rules: CollectionRules | null,
  page: number,
  pageSize = 10,
) {
  const key = JSON.stringify(rules)
  const [settled, setSettled] = useState(key)
  useEffect(() => {
    const timer = window.setTimeout(() => setSettled(key), 600)
    return () => window.clearTimeout(timer)
  }, [key])

  const ready = rules !== null && settled === key && shop !== ''
  const query = useQuery({
    queryKey: [ROOT, 'rule-preview', shop, key, page, pageSize],
    queryFn: () =>
      api.collections.previewRules({ shop, rules: rules!, page, page_size: pageSize }),
    enabled: ready,
    placeholderData: keepPreviousData,
    staleTime: STALE_MS,
    // A refusal (the backend's own message) is shown as it is, not asked for again.
    retry: false,
  })
  return {
    items: query.data?.items ?? [],
    total: query.data?.total ?? query.data?.items.length ?? 0,
    totalPages: query.data?.total_pages ?? 1,
    /** Waiting for the pause after typing, or for the answer. */
    isLoading: rules !== null && (!ready || query.isFetching),
    hasAnswer: query.data !== undefined,
    /** The backend's own sentence about the result ("21 products match these conditions."). */
    message: query.data?.message ?? null,
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

/**
 * Every product of the store, A–Z, 20 at a time, for a suggestion list that **loads more as it is
 * scrolled** (Add collection's product search): `fetchNext` asks for the next page and the pages
 * already read stay in the list. A search narrows it; nothing is asked until `enabled` (the box was
 * clicked into or something was typed).
 */
export function usePickProductsScroll(shop: string, search: string, enabled: boolean) {
  const text = search.trim()
  const query = useInfiniteQuery({
    queryKey: [ROOT, 'pick-products-scroll', shop, text],
    queryFn: ({ pageParam }) =>
      api.products.list({
        ...(text ? { search: text } : {}),
        sort: 'title',
        order: 'asc',
        page: pageParam,
        page_size: 20,
        ...(shop ? { shop } : {}),
      }),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.total_pages ? last.page + 1 : undefined,
    enabled,
    staleTime: STALE_MS,
  })
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    total: query.data?.pages[0]?.total ?? 0,
    hasMore: query.hasNextPage,
    isFetching: query.isFetching,
    isFetchingMore: query.isFetchingNextPage,
    fetchMore: () => void query.fetchNextPage(),
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

/**
 * `GET /collections/{id}/delete-check`: what deleting would affect, asked only when the delete
 * question opens (and never kept: it must be current). A failure is not fatal — the question can
 * still be answered.
 */
export function useCollectionDeleteCheck(id: string, shop: string) {
  const query = useQuery({
    queryKey: [ROOT, 'delete-check', id, shop],
    queryFn: () => api.collections.deleteCheck(id, shop || null),
    staleTime: 0,
    gcTime: 0,
    retry: false,
  })
  return {
    check: query.data ?? null,
    isChecking: query.isPending,
    failed: query.isError,
  }
}

/**
 * `DELETE /collections/{id}`: deletes the collection in Shopify and the CRM (its products stay).
 * The moment the server confirms, the collection leaves every cached list page (the total is
 * corrected) and the lists are re-read quietly. Never retried. `conflict` is true when the API
 * refused because the collection is marked "Do not delete" (409) — the question then asks for
 * `force`.
 */
export function useDeleteCollection() {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (variables: { id: string; shop: string | null; force: boolean }) =>
      api.collections.remove(variables.id, {
        shop: variables.shop,
        force: variables.force,
      }),
    onSuccess: (_result, variables) => {
      queryClient.setQueriesData<CollectionListResponse>(
        { queryKey: [ROOT, 'list'] },
        (current) =>
          current
            ? {
                ...current,
                items: current.items.filter((item) => item.id !== variables.id),
                total: Math.max(0, current.total - 1),
              }
            : current,
      )
      void queryClient.invalidateQueries({ queryKey: [ROOT, 'list'] })
      // What was read about it is gone (a page still showing it keeps its copy until it leaves).
      queryClient.removeQueries({ queryKey: detailKey(variables.id), type: 'inactive' })
    },
  })
  const status = mutation.error instanceof ApiError ? mutation.error.status : undefined
  return {
    remove: mutation.mutateAsync,
    isDeleting: mutation.isPending,
    error: mutation.isError ? toUserMessage(mutation.error) : null,
    conflict: status === 409,
    clearError: mutation.reset,
  }
}

/**
 * The metafields collections have in the store (`GET /collections/metafield-definitions`), in the
 * backend's order: what each is called, which editor it takes (`input`) and whether it is editable.
 * Kept 5 minutes; asked for only once there is a store.
 */
export function useMetafieldDefinitions(shop: string, enabled = true) {
  const query = useQuery({
    queryKey: [ROOT, 'metafield-definitions', shop],
    queryFn: () => api.collections.metafieldDefinitions(shop),
    enabled: enabled && shop !== '',
    staleTime: 5 * 60_000,
    retry: false,
  })
  return {
    /** Every metafield the store has for collections. */
    allDefinitions: query.data ?? [],
    /** The ones the forms show (the FAQ, the description and the short description). */
    definitions: (query.data ?? []).filter(isShownMetafield),
    isPending: query.isPending && enabled && shop !== '',
    error: query.isError ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/** `POST /collections/metafield-definitions`: adds a metafield to collections; the definitions are read again. */
export function useCreateMetafieldDefinition() {
  const client = useQueryClient()
  const mutation = useMutation({
    mutationFn: (body: MetafieldDefinitionBody) =>
      api.collections.createMetafieldDefinition(body),
    onSuccess: () =>
      client.invalidateQueries({ queryKey: [ROOT, 'metafield-definitions'] }),
  })
  return { create: mutation.mutateAsync, isCreating: mutation.isPending }
}

/**
 * The entries a reference metafield can pick (the FAQ entries…), a page at a time as the list is
 * scrolled (`GET /collections/metaobjects`, `first` 50, `after` = the last page's cursor), narrowed by
 * `search`. Nothing is asked until `enabled` (the box was clicked into).
 */
export function useMetaobjects(
  shop: string,
  metafield: string,
  search: string,
  enabled: boolean,
) {
  const text = search.trim()
  const query = useInfiniteQuery({
    queryKey: [ROOT, 'metaobjects', shop, metafield, text],
    queryFn: ({ pageParam }) =>
      api.collections.metaobjects({
        metafield,
        ...(text ? { search: text } : {}),
        first: 50,
        ...(pageParam ? { after: pageParam } : {}),
        ...(shop ? { shop } : {}),
      }),
    initialPageParam: '',
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: enabled && metafield !== '' && shop !== '',
    staleTime: STALE_MS,
    // A refusal (the store's app lacking a scope…) is shown as it is, not asked again on every focus.
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: false,
  })
  return {
    items: query.data?.pages.flatMap((page) => page.items) ?? [],
    hasMore: query.hasNextPage,
    isFetching: query.isFetching,
    isFetchingMore: query.isFetchingNextPage,
    fetchMore: () => void query.fetchNextPage(),
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

/** The names of entries already chosen (`GET /collections/metaobjects?ids=…`), for a collection's saved metafield. */
export function useMetaobjectNames(
  shop: string,
  metafield: string,
  ids: readonly string[],
) {
  const joined = ids.join(',')
  const query = useQuery({
    queryKey: [ROOT, 'metaobject-names', shop, metafield, joined],
    queryFn: () =>
      api.collections.metaobjects({
        metafield,
        ids: joined,
        first: 100,
        ...(shop ? { shop } : {}),
      }),
    enabled: joined !== '' && metafield !== '' && shop !== '',
    staleTime: STALE_MS,
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: false,
  })
  return {
    items: query.data?.items ?? [],
    isLoading: query.isPending && joined !== '',
    error: query.isError ? toUserMessage(query.error) : null,
  }
}
