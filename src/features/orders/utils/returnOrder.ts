import type { OrderDetail } from '../../../lib/api/endpoints.ts'
import { gatewayName, type ReturnOrder } from '../../returns/index.ts'

/**
 * What the Returns tab needs from the order. A line can be refunded up to the units still on it
 * (`current_quantity`); `fulfillable_quantity` is how many of those have not shipped. Shopify has
 * the last word and refuses more than was paid.
 */
export function returnOrderOf(order: OrderDetail, shop: string | null): ReturnOrder {
  return {
    id: order.id,
    shop: order.shop?.key ?? shop,
    currency: order.currency ?? null,
    shippingCharged: order.total_shipping ?? null,
    paymentName:
      (order.payment_gateway_names ?? []).map(gatewayName).filter(Boolean).join(', ') ||
      null,
    lines: order.line_items.flatMap((line) => {
      const quantity = line.current_quantity ?? line.quantity ?? 0
      if (quantity <= 0) return []
      return [
        {
          id: line.id,
          title: line.title ?? 'Item',
          variantTitle: line.variant_title ?? null,
          sku: line.sku ?? null,
          imageUrl: line.image_url ?? null,
          price: line.price ?? null,
          quantity,
          unshipped: Math.min(line.fulfillable_quantity ?? 0, quantity),
        },
      ]
    }),
  }
}
