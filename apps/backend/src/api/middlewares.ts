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
            matcher: "/store/products/:id/reviews",
            methods: ["GET"],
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
    ],
});
