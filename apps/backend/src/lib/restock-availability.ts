import { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, getVariantAvailability } from "@medusajs/framework/utils"

export async function restockAvailability(container: MedusaContainer, variantId: string, channelId: string) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const { data } = await query.graph({
    entity: "product_variant",
    fields: ["id", "title", "manage_inventory", "allow_backorder", "product.id", "product.title", "product.handle", "product.status", "product.sales_channels.id"],
    filters: { id: variantId },
  }, { cache: { enable: false } })
  const variant = data[0] as unknown as {
    id: string; title: string; manage_inventory: boolean; allow_backorder: boolean
    product?: { title: string; handle: string; status: string; sales_channels?: { id: string }[] }
  } | undefined
  if (!variant?.product || variant.product.status !== "published" || !variant.product.handle ||
      !variant.manage_inventory || variant.allow_backorder ||
      !variant.product.sales_channels?.some((channel) => channel.id === channelId)) {
    return { eligible: false as const }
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
  const availability = await getVariantAvailability(freshQuery, { variant_ids: [variantId], sales_channel_id: channelId })
  const quantity = availability[variantId]?.availability
  if (quantity == null) return { eligible: false as const }
  return { eligible: true as const, available: Number(quantity) > 0, variant }
}
