import { MedusaContainer } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"

const INDEX = "product"

// Price lists that start or end, and reservations from orders, change prices and stock without a
// product event, so the product search index is refreshed in place every hour. Until the first
// seed after a migration makes the index ready there is nothing to refresh, so the run is skipped.
export default async function reindexProductSearchJob(container: MedusaContainer) {
  const searchModule = container.resolve(Modules.SEARCH)
  const indexes = await searchModule.listIndexes()
  if (indexes.find((index) => index.name === INDEX)?.status !== "ready") {
    return
  }
  await searchModule.reindex({ index: INDEX, strategy: "in_place" })
}

export const config = { name: "reindex-product-search", schedule: "0 * * * *" }
