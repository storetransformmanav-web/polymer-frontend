import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import { useState } from 'react'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api } from '../../../lib/api/endpoints.ts'
import type {
  DeliveryCreateBody,
  DeliveryUpdateBody,
  OperationsPatchBody,
  ProductDeliveryParams,
} from '../../../lib/api/productOperations.ts'

/**
 * Sage stock per variant for the Stock & deliveries tab (`GET /products/{id}/operations`). Plain server
 * data, so TanStack Query; asked for only when the tab is opened.
 */
export function useProductOperations(productId: string, shop: string | undefined) {
  const query = useQuery({
    queryKey: ['product-operations', productId, shop ?? ''],
    queryFn: () => api.products.operations(productId, shop),
    enabled: productId !== '',
    staleTime: 30_000,
  })
  return {
    data: query.data ?? null,
    isPending: query.isPending,
    isFetching: query.isFetching,
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/**
 * The backend's labels, groups and types for the details / purchasing fields. Cosmetic: a failure just
 * leaves the readable names made from the keys.
 */
export function useDetailFields() {
  const query = useQuery({
    queryKey: ['product-detail-fields'],
    queryFn: () => api.products.detailFields(),
    staleTime: 5 * 60_000,
    retry: false,
  })
  return query.data ?? null
}

/**
 * The variants the matching-item picker lists (`GET /product-details/variants?search=`), asked for only
 * while the picker is open and once something is typed (or for the first page when empty); the
 * previous list stays while the next loads.
 */
export function useMatchingVariants(search: string, enabled: boolean) {
  const query = useQuery({
    queryKey: ['product-detail-variants', search],
    queryFn: () => api.products.matchingVariants(search),
    enabled,
    staleTime: 60_000,
    retry: false,
    placeholderData: keepPreviousData,
  })
  return {
    options: query.data ?? [],
    isLoading: query.isFetching,
    error: query.isError ? toUserMessage(query.error) : null,
  }
}

export const DELIVERY_PAGE_SIZE = 25

/** The product's deliveries for one status tab and, optionally, one variant. */
export function useProductDeliveries(
  productId: string,
  shop: string | undefined,
  status: string,
) {
  const [variantId, setVariantId] = useState('')
  const [page, setPage] = useState(1)
  const params: ProductDeliveryParams = {
    // An empty status is the "All" tab: no `status` is sent, so every delivery comes back.
    ...(status ? { status } : {}),
    page,
    page_size: DELIVERY_PAGE_SIZE,
    ...(variantId ? { variant_id: variantId } : {}),
    ...(shop ? { shop } : {}),
  }
  const query = useQuery({
    queryKey: ['product-deliveries', productId, params],
    queryFn: () => api.products.deliveries(productId, params),
    enabled: productId !== '',
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  })
  return {
    data: query.data ?? null,
    items: query.data?.items ?? [],
    isPending: query.isPending,
    isFetching: query.isFetching,
    page,
    setPage,
    variantId,
    setVariantId: (id: string) => {
      setVariantId(id)
      setPage(1)
    },
    error: query.isError && !query.data ? toUserMessage(query.error) : null,
    retry: () => void query.refetch(),
  }
}

/** The figures, the tabs' counts and the history read again after a delivery is recorded. */
function useRefreshAfterDelivery(productId: string) {
  const queryClient = useQueryClient()
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['product-operations', productId] }),
      queryClient.invalidateQueries({ queryKey: ['product-deliveries', productId] }),
      queryClient.invalidateQueries({ queryKey: ['product-activity', productId] }),
    ])
}

/** Adds a delivery on order (`POST`). Never retried: a repeat would record it twice. */
export function useAddDelivery(productId: string) {
  const refresh = useRefreshAfterDelivery(productId)
  const mutation = useMutation({
    mutationFn: (body: DeliveryCreateBody) => api.products.addDelivery(productId, body),
    onSuccess: refresh,
  })
  return {
    add: mutation.mutateAsync,
    isAdding: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

/** Records what has arrived (`PATCH`). Never retried. A record only: stock is not changed. */
export function useReceiveDelivery(productId: string) {
  const refresh = useRefreshAfterDelivery(productId)
  const mutation = useMutation({
    mutationFn: (request: { id: string; body: DeliveryUpdateBody }) =>
      api.products.updateDelivery(productId, request.id, request.body),
    onSuccess: refresh,
  })
  return {
    receive: mutation.mutateAsync,
    isReceiving: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}

/**
 * Saves one group of a variant's details (`PATCH /products/{id}/operations/{variant_id}`). Never retried.
 * When the backend confirms, the operations are read again so the card shows exactly what it holds.
 */
export function useSaveVariantDetails(productId: string, shop: string | undefined) {
  const queryClient = useQueryClient()
  const mutation = useMutation({
    mutationFn: (request: { variantId: string; body: OperationsPatchBody }) =>
      api.products.updateOperations(productId, request.variantId, request.body, shop),
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['product-operations', productId] }),
        queryClient.invalidateQueries({ queryKey: ['product-activity', productId] }),
      ]),
  })
  return {
    save: mutation.mutateAsync,
    isSaving: mutation.isPending,
    error: mutation.error ? toUserMessage(mutation.error) : null,
    reset: mutation.reset,
  }
}
