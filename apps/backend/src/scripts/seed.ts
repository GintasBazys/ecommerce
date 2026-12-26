import type { ExecArgs } from "@medusajs/framework/types"

import seedBlog from "./seed-blog"
import seedCatalog from "./seed-catalog"
import seedGiftCards from "./seed-gift-cards"
import seedHomeContent from "./seed-home-content"
import seedReturns from "./seed-returns"

// The whole sample shop, for development and the E2E tests. A real shop picks single scripts instead
// (deploy/hetzner/README.md, Setup scripts).
// Run: docker compose exec medusa pnpm seed
export default async function seed(args: ExecArgs) {
  // First: returns and gift cards build on its shipping options and tax regions.
  await seedCatalog(args)
  await seedHomeContent(args)
  await seedBlog(args)
  await seedReturns(args)
  await seedGiftCards(args)
}
