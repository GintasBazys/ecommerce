import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { createFindParams } from "@medusajs/medusa/api/utils/validators"
import { z } from "@medusajs/framework/zod"
import { PRODUCT_REVIEW_MODULE } from "../../../modules/product-review"
import ProductReviewModuleService from "../../../modules/product-review/service"

export const GetAdminReviewsSchema = createFindParams({ limit: 20 })

type GetAdminReviewsQuery = z.infer<typeof GetAdminReviewsSchema>

export const GET = async (
  req: AuthenticatedMedusaRequest<unknown, GetAdminReviewsQuery>,
  res: MedusaResponse
) => {
  const reviewModuleService: ProductReviewModuleService = req.scope.resolve(
    PRODUCT_REVIEW_MODULE
  )

  const { limit, offset } = req.validatedQuery

  const [reviews, count] = await reviewModuleService.listAndCountReviews(
    {},
    {
      take: limit,
      skip: offset,
      order: {
        created_at: "DESC",
      },
    }
  )

  res.json({
    reviews,
    count,
    limit,
    offset,
  })
}
