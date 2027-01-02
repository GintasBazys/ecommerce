import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { applyTranslations } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { toStoreBlogPostSummary } from "../../../../lib/blog";
import { createStoreListParams } from "../../../../lib/list-params";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";

export const GetStoreBlogPostsSchema = createStoreListParams({ limit: 15, maxLimit: 100 }).merge(
  z.object({
    q: z.string().optional(),
    category_id: z.string().optional(),
    // Leaves one post out, for "keep reading" lists on an article page.
    exclude_id: z.string().optional(),
  })
);

type GetStoreBlogPostsQuery = z.infer<typeof GetStoreBlogPostsSchema>;

// Published posts, newest first, without the article body, in the request's locale where translated.
// The `q` search matches the original (English) title only.
export async function GET(req: MedusaRequest<unknown, GetStoreBlogPostsQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const { limit, offset, q, category_id, exclude_id } = req.validatedQuery;

  const filters: Record<string, unknown> = {
    status: "published",
  };

  if (q) {
    filters.title = { $ilike: `%${q}%` };
  }

  if (category_id) {
    filters.category_id = category_id;
  }

  if (exclude_id) {
    filters.id = { $ne: exclude_id };
  }

  const [posts, count] = await blogService.listAndCountBlogPosts(filters, {
    take: limit,
    skip: offset,
    order: {
      published_at: "DESC",
      created_at: "DESC",
    },
  });

  await applyTranslations({ localeCode: req.locale, objects: posts, container: req.scope });

  res.status(200).json({
    posts: posts.map(toStoreBlogPostSummary),
    count,
    limit,
    offset,
  });
}
