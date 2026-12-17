import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, getVariantAvailability } from "@medusajs/framework/utils"

export type RestockVariant = {
  id: string
  title: string
  product: { id: string; title: string; handle: string }
  /** Whether the variant can be bought in the sales channel right now. */
  available: boolean
}

type VariantRecord = {
  id: string
  title: string | null
  manage_inventory: boolean
  allow_backorder: boolean
  product: { id: string; title: string; handle: string | null; status: string; sales_channels: { id: string }[] | null } | null
}

/**
 * Returns the variants that support back-in-stock alerts in the sales channel:
 * published, sold in the channel, inventory-managed without backorders, and
 * stocked at one of the channel's locations. Variants missing from the result
 * are not eligible.
 */
export async function getRestockVariants(container: MedusaContainer, salesChannelId: string, variantIds: string[]): Promise<Map<string, RestockVariant>> {
  const result = new Map<string, RestockVariant>()
  if (!variantIds.length) {
    return result
  }
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "title", "manage_inventory", "allow_backorder", "product.id", "product.title", "product.handle", "product.status", "product.sales_channels.id"],
    filters: { id: variantIds },
  }, { cache: { enable: false } })
  const eligible = (data as VariantRecord[]).flatMap(({ id, title, manage_inventory, allow_backorder, product }) =>
    product?.status === "published" && product.handle && manage_inventory && !allow_backorder &&
    product.sales_channels?.some((channel) => channel.id === salesChannelId)
      ? [{ id, title: title ?? "", product: { id: product.id, title: product.title, handle: product.handle } }]
      : [])
  if (!eligible.length) {
    return result
  }
  // Medusa's availability helper supplies cache options internally. Force fresh
  // inventory and channel-location reads so restocks and reservations are seen
  // immediately by both the subscription check and the notification worker.
  const freshQuery = new Proxy(query, {
    get(target, property, receiver) {
      if (property !== "graph") return Reflect.get(target, property, receiver)
      return (input: Parameters<typeof query.graph>[0], options?: Parameters<typeof query.graph>[1]) =>
        target.graph(input, { ...options, cache: { enable: false } })
    },
  })
  const availability = await getVariantAvailability(freshQuery, { variant_ids: eligible.map((variant) => variant.id), sales_channel_id: salesChannelId })
  for (const variant of eligible) {
    const quantity = availability[variant.id]?.availability
    if (quantity == null) continue
    result.set(variant.id, { ...variant, available: Number(quantity) > 0 })
  }
  return result
}
