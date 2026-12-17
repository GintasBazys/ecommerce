import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { deleteLocalizedHandlesWorkflow } from "../workflows/delete-localized-handles"

// Frees a deleted product's or category's localized handles (src/modules/localized-handle) for reuse.
// Blog posts and categories drop theirs in their own delete workflows.
export default async function localizedHandlesCleanupHandler({ event, container }: SubscriberArgs<{ id: string }>) {
  await deleteLocalizedHandlesWorkflow(container).run({ input: { entity_ids: [event.data.id] } })
}

export const config: SubscriberConfig = {
  event: ["product.deleted", "product-category.deleted"],
}
