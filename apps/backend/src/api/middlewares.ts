import {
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
import {
  GetStoreReviewsSchema,
  PostStoreReviewSchema,
} from "./store/reviews/route"
import { PostAuthUpdateSchema } from "./auth/[actor_type]/[auth_provider]/update/route"

export default defineMiddlewares({
  routes: [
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
