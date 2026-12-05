import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { blogLocaleFilter, countPostsByCategory } from "../../../../lib/blog";
import { normalizeContentLocale } from "../../../../lib/locale";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";

export const GetStoreBlogCategoriesSchema = createFindParams().merge(
  z.object({
    locale: z.string().optional(),
  })
);

type GetStoreBlogCategoriesQuery = z.infer<typeof GetStoreBlogCategoriesSchema>;

// Active categories for one locale in admin order, each with its published post count for that locale.
export async function GET(req: MedusaRequest<GetStoreBlogCategoriesQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const query = req.validatedQuery ?? {};
  const { limit = 15, offset = 0 } = query;
  const locale = normalizeContentLocale(query.locale ?? req.locale);

  const [[categories, count], publishedPosts] = await Promise.all([
    blogService.listAndCountBlogCategories(
      {
        is_active: true,
        ...blogLocaleFilter(locale),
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
    blogService.listBlogPosts({ status: "published", ...blogLocaleFilter(locale) }, { select: ["id", "category_id"] }),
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
