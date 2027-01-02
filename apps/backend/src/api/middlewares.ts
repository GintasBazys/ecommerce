import {
  authenticate,
  configureStoreSearch,
  defineMiddlewares,
  MedusaRequestHandler,
  MiddlewareVerb,
  validateAndTransformBody,
  validateAndTransformQuery,
} from "@medusajs/framework/http"

import {
  GetAdminAnnouncementMessagesSchema,
  PostAdminCreateAnnouncementMessageSchema,
} from "./admin/announcement-bar/messages/route"
import { PostAdminUpdateAnnouncementMessageSchema } from "./admin/announcement-bar/messages/[id]/route"
import {
  PostAdminCreateHomeBannerSchema,
  PostAdminUpdateHomeBannerSchema,
  PostAdminUpsertHomeSeoBlockSchema,
} from "./admin/home-content/validators"
import { PostAdminUpdateReviewsStatusSchema } from "./admin/reviews/status/route"
import { CreateCategoryImagesSchema } from "./admin/categories/[category_id]/images/route"
import {
  DeleteCategoryImagesSchema,
  UpdateCategoryImagesSchema,
} from "./admin/categories/[category_id]/images/batch/route"
import { PostStoreReviewSchema } from "./store/reviews/route"
import { GetStoreProductReviewsSchema } from "./store/products/[id]/reviews/route"
import { PostAuthUpdateSchema } from "./auth/[actor_type]/[auth_provider]/update/route"
import { PostInvoiceConfigSchema } from "./admin/invoice-config/route"
import { PostStoreCartUseStoreCreditSchema } from "./store/carts/[id]/use-store-credit/route"
import { PostStoreWishlistSchema } from "./store/wishlists/route"
import { PostRestockRequestSchema } from "./store/restock-requests/validators"
import { GetAdminBlogPostsSchema, PostAdminCreateBlogPostSchema } from "./admin/blog/posts/route"
import { PostAdminUpdateBlogPostSchema } from "./admin/blog/posts/[id]/route"
import { GetAdminBlogCategoriesSchema, PostAdminCreateBlogCategorySchema } from "./admin/blog/categories/route"
import { PostAdminUpdateBlogCategorySchema } from "./admin/blog/categories/[id]/route"
import { GetAdminReviewsSchema } from "./admin/reviews/route"
import { GetStoreCategoryProductsSchema } from "./store/category-products/route"
import { GetStoreOnSaleProductsSchema } from "./store/products/on-sale/route"
import { GetStoreBlogPostsSchema } from "./store/blog/posts/route"
import { GetStoreBlogCategoriesSchema } from "./store/blog/categories/route"
import { emailpassGuardRoutes } from "../lib/emailpass-guard"
import { requireStorefrontProxy } from "../lib/storefront-proxy"
import { storeListingMiddlewares, StoreListingSchema } from "../lib/store-product-listing"
import { localizeStoreHandles } from "../lib/localized-handles"
import { translateStoreReturnReasons } from "../lib/return-reason-translations"
import { GetStoreLocalizedHandleSchema } from "./store/localized-handles/route"
import { GetAdminLocalizedHandlesSchema, PostAdminLocalizedHandlesSchema } from "./admin/localized-handles/route"
import { PostAdminDeclineReturnSchema, PostAdminReturnLabelSchema, RETURN_LABEL_BODY_LIMIT } from "./admin/return-requests/validators"
import { refuseCancelWithUsedGiftCards } from "../lib/canceled-order-gift-cards"

// Medusa's store category routes accept only an allow-list of fields and silently drop the rest,
// so the linked category images (src/links/product-category-image.ts) must be allowed explicitly.
// Only the public fields are allowed. The matcher has no method on purpose: with one, this ran after
// Medusa's own query validation and had no effect.
const STORE_CATEGORY_IMAGE_FIELDS = ["product_category_image.url", "product_category_image.type"]

const allowStoreCategoryImages: MedusaRequestHandler = (req, _res, next) => {
  req.allowed = [...(req.allowed ?? []), ...STORE_CATEGORY_IMAGE_FIELDS]
  next()
}

// The storefront decides which delivered items can still be returned from when each fulfillment was
// delivered (server/utils/returns.ts). Medusa's store order route doesn't allow these fields; the
// route is storefront-only (below), so nothing new reaches the browser through it.
const STORE_ORDER_RETURN_FIELDS = ["fulfillments.delivered_at", "fulfillments.shipped_at", "fulfillments.items.line_item_id"]

const allowStoreOrderReturnFields: MedusaRequestHandler = (req, _res, next) => {
  req.allowed = [...(req.allowed ?? []), ...STORE_ORDER_RETURN_FIELDS]
  next()
}

// Refunds lower an order's total through credit lines, so the storefront needs those to list what an order was placed
// for. Medusa returns them with a single order, but doesn't allow them on a customer's list of orders.
const allowStoreOrderCreditLines: MedusaRequestHandler = (req, _res, next) => {
  req.allowed = [...(req.allowed ?? []), "credit_lines"]
  next()
}

// Routes only the storefront's Nuxt server may call (see src/lib/storefront-proxy.ts), because Medusa answers
// anyone without a check that the storefront route in front of them runs:
// - order details and invoices: Medusa returns the whole order (email, addresses, items) to anyone
//   holding its id, while the storefront only shows it to the shopper who placed it;
// - order transfers: requesting one returns the whole order to any signed-in customer when a guest placed it.
//   The storefront has no route for transfers, so nobody can use these;
// - return requests: Medusa creates a return for anyone holding the order id, without checking that
//   the items were delivered or are still in the return window. The storefront checks both, for the
//   signed-in customer who placed the order. The same goes for listing and canceling an order's returns;
// - restock requests: Turnstile, so bots can't sign arbitrary addresses up for back-in-stock emails.
// Express matches these against the path as sent, so a literal segment only guards a route that has that same
// literal segment. Where Medusa's route has a parameter there, use one here too and check its value, as
// src/lib/emailpass-guard.ts does. Where Medusa's route has a literal segment, use the literal: Medusa registers
// literal paths before ones with parameters, so /transfer/:action here would run after /transfer/request answered.
const STOREFRONT_ONLY_ROUTES: { matcher: string; method: MiddlewareVerb }[] = [
  { matcher: "/store/orders/:id", method: "GET" },
  { matcher: "/store/orders/:id/invoices", method: "GET" },
  { matcher: "/store/orders/:id/transfer/request", method: "POST" },
  { matcher: "/store/orders/:id/transfer/accept", method: "POST" },
  { matcher: "/store/orders/:id/transfer/decline", method: "POST" },
  { matcher: "/store/orders/:id/transfer/cancel", method: "POST" },
  { matcher: "/store/returns", method: "POST" },
  { matcher: "/store/orders/:id/returns", method: "GET" },
  { matcher: "/store/orders/:id/returns/:return_id/cancel", method: "POST" },
  { matcher: "/store/restock-requests", method: "POST" },
]

export default defineMiddlewares({
  routes: [
    // Product, category and blog handles in store responses follow the request's locale
    // (src/modules/localized-handle).
    {
      matcher: "/store/*",
      middlewares: [localizeStoreHandles],
    },
    // Medusa's store route returns return reasons untranslated.
    {
      matcher: "/store/return-reasons",
      methods: ["GET"],
      middlewares: [translateStoreReturnReasons],
    },
    {
      matcher: "/store/localized-handles",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetStoreLocalizedHandleSchema, {})],
    },
    {
      matcher: "/admin/localized-handles",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetAdminLocalizedHandlesSchema, {})],
    },
    {
      matcher: "/admin/localized-handles",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminLocalizedHandlesSchema)],
    },
    ...STOREFRONT_ONLY_ROUTES.map(({ matcher, method }) => ({
      matcher,
      methods: [method],
      middlewares: [requireStorefrontProxy],
    })),
    ...emailpassGuardRoutes,
    // The social sign-in page calls this with the token from the provider callback, before a
    // customer exists, so registered and unregistered identities are both allowed.
    {
      matcher: "/store/identity",
      methods: ["POST"],
      middlewares: [authenticate("customer", ["bearer"], { allowUnregistered: true })],
    },
    // Without these, the custom list routes ignore limit, offset and filters (req.validatedQuery is unset). A list's
    // default page size is set in its schema (createStoreListParams); a defaultLimit here never applies, and
    // neither do default fields: the handlers read their modules directly and choose the fields themselves.
    {
      matcher: "/store/blog/posts",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetStoreBlogPostsSchema, { isList: true })],
    },
    {
      matcher: "/store/blog/categories",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetStoreBlogCategoriesSchema, { isList: true })],
    },
    {
      matcher: "/admin/blog/posts",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetAdminBlogPostsSchema, { isList: true })],
    },
    {
      matcher: "/admin/blog/categories",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetAdminBlogCategoriesSchema, { isList: true })],
    },
    {
      matcher: "/admin/blog/posts",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminCreateBlogPostSchema)],
    },
    {
      matcher: "/admin/blog/posts/:id",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminUpdateBlogPostSchema)],
    },
    {
      matcher: "/admin/blog/categories",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminCreateBlogCategorySchema)],
    },
    {
      matcher: "/admin/blog/categories/:id",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminUpdateBlogCategorySchema)],
    },
    {
      matcher: "/store/category-products",
      methods: ["GET"],
      middlewares: storeListingMiddlewares(GetStoreCategoryProductsSchema),
    },
    {
      matcher: "/store/products/bestselling",
      methods: ["GET"],
      middlewares: storeListingMiddlewares(StoreListingSchema),
    },
    {
      matcher: "/store/products/on-sale",
      methods: ["GET"],
      middlewares: storeListingMiddlewares(GetStoreOnSaleProductsSchema),
    },
    {
      matcher: "/store/product-categories",
      middlewares: [allowStoreCategoryImages],
    },
    // Medusa's POST /store/search answers only for the indexes opted in here. The product index
    // (src/search/product.ts) is narrowed to published products in the key's sales channels.
    {
      matcher: "/store/search",
      methods: ["POST"],
      middlewares: [configureStoreSearch({ allowed_indexes: { product: true } })],
    },
    // No method, like the category matcher above, so these run before Medusa's query validation.
    {
      matcher: "/store/orders",
      middlewares: [allowStoreOrderCreditLines],
    },
    {
      matcher: "/store/orders/:id",
      middlewares: [allowStoreOrderReturnFields],
    },
    {
      matcher: "/store/restock-requests",
      methods: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"], { allowUnauthenticated: true }),
        validateAndTransformBody(PostRestockRequestSchema),
      ],
    },
    {
      matcher: "/admin/orders/:id/cancel",
      methods: ["POST"],
      middlewares: [refuseCancelWithUsedGiftCards],
    },
    {
      matcher: "/admin/return-requests/:id/label",
      methods: ["POST"],
      bodyParser: { sizeLimit: RETURN_LABEL_BODY_LIMIT },
      middlewares: [validateAndTransformBody(PostAdminReturnLabelSchema)],
    },
    {
      matcher: "/admin/return-requests/:id/decline",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminDeclineReturnSchema)],
    },
    {
      matcher: "/admin/invoice-config",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostInvoiceConfigSchema)],
    },
    {
      matcher: "/admin/announcement-bar/messages",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetAdminAnnouncementMessagesSchema, { isList: true })],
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
      matcher: "/admin/home-content/banners",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminCreateHomeBannerSchema)],
    },
    {
      matcher: "/admin/home-content/banners/:id",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminUpdateHomeBannerSchema)],
    },
    {
      matcher: "/admin/home-content/seo",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminUpsertHomeSeoBlockSchema)],
    },
    {
      matcher: "/auth/:actor_type/:auth_provider/update",
      methods: ["POST"],
      middlewares: [validateAndTransformBody(PostAuthUpdateSchema)],
    },
    {
      matcher: "/admin/reviews",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetAdminReviewsSchema, { isList: true })],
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
      matcher: "/store/products/:id/reviews",
      methods: ["GET"],
      middlewares: [validateAndTransformQuery(GetStoreProductReviewsSchema, { isList: true })],
    },
    {
      matcher: "/store/reviews",
      methods: ["POST"],
      middlewares: [authenticate("customer", ["session", "bearer"]), validateAndTransformBody(PostStoreReviewSchema)],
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
    {
      matcher: "/store/carts/:id/use-store-credit",
      methods: ["POST"],
      middlewares: [
        authenticate("customer", ["session", "bearer"]),
        validateAndTransformBody(PostStoreCartUseStoreCreditSchema),
      ],
    },
  ],
})
