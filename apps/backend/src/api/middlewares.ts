import {
  authenticate,
  defineMiddlewares,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"

import {
  GetAdminAnnouncementMessagesSchema,
  PostAdminCreateAnnouncementMessageSchema,
} from "./admin/announcement-bar/messages/route"
import { PostAdminUpdateAnnouncementMessageSchema } from "./admin/announcement-bar/messages/[id]/route"
import { PostAdminUpdateReviewsStatusSchema } from "./admin/reviews/status/route"
import { CreateCategoryImagesSchema } from "./admin/categories/[category_id]/images/route"
import {
  DeleteCategoryImagesSchema,
  UpdateCategoryImagesSchema,
} from "./admin/categories/[category_id]/images/batch/route"
import {
  GetStoreReviewsSchema,
  PostStoreReviewSchema,
} from "./store/reviews/route"
import { PostAuthUpdateSchema } from "./auth/[actor_type]/[auth_provider]/update/route"
import { PostInvoiceConfigSchema } from "./admin/invoice-config/route"
import { PostStoreWishlistSchema } from "./store/wishlists/route"
import { PostRestockRequestSchema } from "./store/restock-requests/validators"
import { restockRateLimit } from "./store/restock-requests/rate-limit"

export default defineMiddlewares({
  routes: [
    {
      matcher: "/store/restock-requests",
      methods: ["POST"],
      middlewares: [restockRateLimit, authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }), validateAndTransformBody(PostRestockRequestSchema)],
    },
    {
      matcher: "/admin/invoice-config",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostInvoiceConfigSchema)],
    },
    {
      matcher: "/admin/announcement-bar/messages",
      methods: ["GET"],
      middlewares: [
        validateAndTransformQuery(GetAdminAnnouncementMessagesSchema, {
          defaults: ["id", "message", "link_url", "is_active", "starts_at", "ends_at", "sort_order", "created_at", "updated_at"],
          isList: true,
          defaultLimit: 50,
        }),
      ],
    },
    {
      matcher: "/admin/announcement-bar/messages",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminCreateAnnouncementMessageSchema)],
    },
    {
      matcher: "/admin/announcement-bar/messages/:id",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminUpdateAnnouncementMessageSchema)],
    },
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
      matcher: "/admin/categories/:category_id/images",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(CreateCategoryImagesSchema)],
    },
    {
      matcher: "/admin/categories/:category_id/images/batch",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(UpdateCategoryImagesSchema)],
    },
    {
      matcher: "/admin/categories/:category_id/images/batch",
      methods: ["DELETE"],
      middlewares: [validateAndTransformBody(DeleteCategoryImagesSchema)],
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
    {
      matcher: "/store/wishlists",
      methods: ["GET"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
    {
      matcher: "/store/wishlists",
      methods: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"]),
        validateAndTransformBody(PostStoreWishlistSchema),
      ],
    },
    {
      matcher: "/store/wishlists/:id",
      methods: ["DELETE"],
      middlewares: [authenticate("customer", ["session", "bearer"])],
    },
  ],
})
