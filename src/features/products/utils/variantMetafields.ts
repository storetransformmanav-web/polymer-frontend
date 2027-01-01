import type { ShopifyField } from '../../../lib/api/shopifyFields.ts'
import { newKey, type MetafieldEditDraft } from './editDraft.ts'

/** A blank new field taken from a store field (namespace, key and type are the store's own). */
export function fieldFromDefinition(
  definition: ShopifyField,
  variantId: string | null,
): MetafieldEditDraft {
  return {
    key: newKey('new-metafield'),
    variantId,
    namespace: definition.namespace,
    metaKey: definition.key,
    type: definition.type || 'single_line_text_field',
    value: '',
    isNew: true,
    removed: false,
  }
}
