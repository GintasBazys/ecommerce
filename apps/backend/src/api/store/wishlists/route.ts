import type {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { WISHLIST_MODULE } from "../../../modules/wishlist"
import WishlistModuleService from "../../../modules/wishlist/service"
import { addWishlistItemWorkflow } from "../../../workflows/add-wishlist-item"

export const PostStoreWishlistSchema = z.object({
  product_id: z.string().min(1),
})

export type PostStoreWishlistReq = z.infer<typeof PostStoreWishlistSchema>

// The storefront asks for the whole list on every page, so the newest this many are all it knows about.
const MAX_WISHLIST_ITEMS = 500

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) {
  const customerId = req.auth_context.actor_id
  const wishlistModuleService: WishlistModuleService = req.scope.resolve(
    WISHLIST_MODULE
  )

  const wishlistItems = await wishlistModuleService.listWishlistItems(
    {
      customer_id: customerId,
    },
    {
      select: ["id", "customer_id", "product_id", "created_at"],
      order: {
        created_at: "DESC",
      },
      take: MAX_WISHLIST_ITEMS,
    }
  )

  res.json({
    wishlist: {
      customer_id: customerId,
      items: wishlistItems,
    },
  })
}

export async function POST(
  req: AuthenticatedMedusaRequest<PostStoreWishlistReq>,
  res: MedusaResponse
) {
  const { result } = await addWishlistItemWorkflow(req.scope).run({
    input: {
      customer_id: req.auth_context.actor_id,
      product_id: req.validatedBody.product_id,
    },
  })

  res.json({ wishlist_item: result.wishlist_item })
}
