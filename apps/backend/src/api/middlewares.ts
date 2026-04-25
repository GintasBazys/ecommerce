import {
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"

import { PostAdminUpdateReviewsStatusSchema } from "./admin/reviews/status/route"
import {
  GetStoreReviewsSchema,
  PostStoreReviewSchema,
} from "./store/reviews/route"
import { PostAuthUpdateSchema } from "./auth/[actor_type]/[auth_provider]/update/route"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/auth/:actor_type/:auth_provider/update",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAuthUpdateSchema)],
    },
    {
      matcher: "/admin/reviews/status",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminUpdateReviewsStatusSchema)],
    },
    {
      matcher: "/store/reviews",
      methods: ["GET"],
      middlewares: [
        validateAndTransformQuery(GetStoreReviewsSchema, {
          defaults: [
            "id",
            "title",
            "content",
            "rating",
            "first_name",
            "last_name",
            "product_id",
            "created_at",
            "updated_at",
          ],
          isList: true,
          defaultLimit: 20,
        }),
      ],
    },
    {
      matcher: "/store/products/:id/reviews",
      methods: ["GET"],
      middlewares: [
        validateAndTransformQuery(GetStoreReviewsSchema, {
          defaults: [
            "id",
            "title",
            "content",
            "rating",
            "first_name",
            "last_name",
            "product_id",
            "created_at",
            "updated_at",
          ],
          isList: true,
          defaultLimit: 10,
        }),
      ],
    },
    {
      matcher: "/store/reviews",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostStoreReviewSchema)],
    },
  ],
})
