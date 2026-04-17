import { defineMiddlewares, authenticate, validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework";
import multer from "multer";
import { PostStoreReviewSchema } from "./store/reviews/route";
import { GetAdminReviewsSchema } from "./admin/reviews/route";
import { PostAdminUpdateReviewsStatusSchema } from "./admin/reviews/status/route";
import { GetStoreReviewsSchema } from "./store/products/[id]/reviews/route";
import { CreateCategoryImagesSchema } from "./admin/categories/[category_id]/images/route";
import { UpdateCategoryImagesSchema } from "./admin/categories/[category_id]/images/batch/route";
import { DeleteCategoryImagesSchema } from "./admin/categories/[category_id]/images/batch/route";
import { DeleteDigitalProductFilesSchema } from "./admin/digital-products/delete/route";
import { GetAdminBlogCategoriesSchema, PostAdminCreateBlogCategorySchema } from "./admin/blog/categories/route";
import { PostAdminUpdateBlogCategorySchema } from "./admin/blog/categories/[id]/route";
import { GetAdminBlogPostsSchema, PostAdminCreateBlogPostSchema } from "./admin/blog/posts/route";
import { PostAdminUpdateBlogPostSchema } from "./admin/blog/posts/[id]/route";
import { GetStoreBlogPostsSchema } from "./store/blog/posts/route";
import { GetStoreBlogCategoriesSchema } from "./store/blog/categories/route";
import { GetStoreBestsellingProductsSchema } from "./store/products/bestselling/route";

const upload = multer({ storage: multer.memoryStorage() });

export default defineMiddlewares({
    routes: [
        {
            matcher: "/admin/digital-products/upload**",
            method: "POST",
            middlewares: [upload.array("files")],
        },
        {
            matcher: "/admin/digital-products/delete",
            method: ["DELETE"],
            middlewares: [validateAndTransformBody(DeleteDigitalProductFilesSchema)],
        },
        {
            method: ["POST"],
            matcher: "/store/reviews",
            middlewares: [authenticate("customer", ["session", "bearer"]), validateAndTransformBody(PostStoreReviewSchema)],
        },
        {
            matcher: "/admin/reviews",
            method: ["GET"],
            middlewares: [
                validateAndTransformQuery(GetAdminReviewsSchema, {
                    isList: true,
                    defaults: [
                        "id",
                        "title",
                        "content",
                        "rating",
                        "product_id",
                        "customer_id",
                        "status",
                        "created_at",
                        "updated_at",
                        "product.*",
                    ],
                }),
            ],
        },
        {
            matcher: "/admin/reviews/status",
            method: ["POST"],
            middlewares: [validateAndTransformBody(PostAdminUpdateReviewsStatusSchema)],
        },
        {
            matcher: "/store/products/bestselling",
            method: ["GET"],
            middlewares: [validateAndTransformQuery(GetStoreBestsellingProductsSchema, {
                isList: true,
            })],
        },
        {
            matcher: "/store/products/:id/reviews",
            method: ["GET"],
            middlewares: [
                validateAndTransformQuery(GetStoreReviewsSchema, {
                    isList: true,
                    defaults: ["id", "rating", "title", "first_name", "last_name", "content", "created_at"],
                }),
            ],
        },
        {
            matcher: "/admin/categories/:category_id/images",
            method: ["POST"],
            middlewares: [validateAndTransformBody(CreateCategoryImagesSchema)],
        },
        {
            matcher: "/admin/categories/:category_id/images/batch",
            method: ["POST"],
            middlewares: [validateAndTransformBody(UpdateCategoryImagesSchema)],
        },
        {
            matcher: "/admin/categories/:category_id/images/batch",
            method: ["DELETE"],
            middlewares: [validateAndTransformBody(DeleteCategoryImagesSchema)],
        },
        {
            matcher: "/admin/blog/categories",
            method: ["GET"],
            middlewares: [
                validateAndTransformQuery(GetAdminBlogCategoriesSchema, {
                    isList: true,
                    defaults: ["id", "name", "slug", "description", "is_active", "created_at", "updated_at"],
                }),
            ],
        },
        {
            matcher: "/admin/blog/categories",
            method: ["POST"],
            middlewares: [validateAndTransformBody(PostAdminCreateBlogCategorySchema)],
        },
        {
            matcher: "/admin/blog/categories/:id",
            method: ["POST"],
            middlewares: [validateAndTransformBody(PostAdminUpdateBlogCategorySchema)],
        },
        {
            matcher: "/admin/blog/posts",
            method: ["GET"],
            middlewares: [
                validateAndTransformQuery(GetAdminBlogPostsSchema, {
                    isList: true,
                    defaults: [
                        "id",
                        "title",
                        "slug",
                        "excerpt",
                        "content_html",
                        "thumbnail",
                        "status",
                        "published_at",
                        "category_id",
                        "author_id",
                        "created_at",
                        "updated_at",
                    ],
                }),
            ],
        },
        {
            matcher: "/admin/blog/posts",
            method: ["POST"],
            middlewares: [validateAndTransformBody(PostAdminCreateBlogPostSchema)],
        },
        {
            matcher: "/admin/blog/posts/:id",
            method: ["POST"],
            middlewares: [validateAndTransformBody(PostAdminUpdateBlogPostSchema)],
        },
        {
            matcher: "/store/blog/posts",
            method: ["GET"],
            middlewares: [
                validateAndTransformQuery(GetStoreBlogPostsSchema, {
                    isList: true,
                    defaults: [
                        "id",
                        "title",
                        "slug",
                        "excerpt",
                        "content_html",
                        "thumbnail",
                        "status",
                        "published_at",
                        "category_id",
                        "created_at",
                        "updated_at",
                    ],
                }),
            ],
        },
        {
            matcher: "/store/blog/categories",
            method: ["GET"],
            middlewares: [
                validateAndTransformQuery(GetStoreBlogCategoriesSchema, {
                    isList: true,
                    defaults: ["id", "name", "slug", "description", "is_active", "created_at", "updated_at"],
                }),
            ],
        },
    ],
});
