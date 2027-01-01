import { useMutation } from '@tanstack/react-query'
import { useAppDispatch } from '../../../app/store/hooks.ts'
import { productDetailsReplaced } from '../../../app/store/productsSlice.ts'
import { toUserMessage } from '../../../lib/api/ApiError.ts'
import { api, type CustomFieldAnswer } from '../../../lib/api/endpoints.ts'
import { useRefreshAfterSave } from './useSaveProduct.ts'

interface AddArg {
  productId: string
  /** The product's store key (sent as `shop=`). */
  shop?: string | null
  /** Left out = the field is saved on the product itself. */
  variantId?: string | null
  name: string
  value: string
}

/**
 * Adds a custom field by name and value (`POST /products/{id}/custom-fields`). The updated product
 * the backend answers with goes straight into the details cache, then the product, list and sync
 * status are re-read quietly. Never retried (a repeat could add the field twice). A refusal (422,
 * 409) is the backend's own plain message, in `error`.
 */
export function useAddCustomField() {
  const dispatch = useAppDispatch()
  const refreshAfterSave = useRefreshAfterSave()
  const mutation = useMutation<CustomFieldAnswer, Error, AddArg>({
    retry: false,
    mutationFn: ({ productId, shop, variantId, name, value }) =>
      api.products.addCustomField(
        productId,
        { ...(variantId ? { variant_id: variantId } : {}), name, value },
        shop,
      ),
    onSuccess: (answer, { productId }) => {
      if (answer.product) dispatch(productDetailsReplaced(answer.product))
      refreshAfterSave(productId, {})
    },
  })
  return {
    add: (arg: AddArg) => mutation.mutateAsync(arg).catch(() => null),
    isSaving: mutation.isPending,
    error: mutation.isError ? toUserMessage(mutation.error) : null,
    clearError: () => mutation.reset(),
  }
}
