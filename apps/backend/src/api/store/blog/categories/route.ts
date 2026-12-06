import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { countPostsByCategory } from "../../../../lib/blog";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";

export const GetStoreBlogCategoriesSchema = createFindParams();

type GetStoreBlogCategoriesQuery = z.infer<typeof GetStoreBlogCategoriesSchema>;

// Active categories in admin order, each with its published post count.
export async function GET(req: MedusaRequest<GetStoreBlogCategoriesQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const query = req.validatedQuery ?? {};
  const { limit = 15, offset = 0 } = query;

  const [[categories, count], publishedPosts] = await Promise.all([
    blogService.listAndCountBlogCategories(
      {
        is_active: true,
      },
      {
        take: limit,
        skip: offset,
        order: {
          sort_order: "ASC",
          name: "ASC",
        },
      }
    ),
    blogService.listBlogPosts({ status: "published" }, { select: ["id", "category_id"] }),
  ]);

  const postCounts = countPostsByCategory(publishedPosts);

  res.status(200).json({
    categories: categories.map((category) => ({
      ...category,
      post_count: postCounts.get(category.id) ?? 0,
    })),
    count,
    limit,
    offset,
  });
}
