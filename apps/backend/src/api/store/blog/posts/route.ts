import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { applyTranslations } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { toStoreBlogPostSummary } from "../../../../lib/blog";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";

export const GetStoreBlogPostsSchema = createFindParams().merge(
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
export async function GET(req: MedusaRequest<GetStoreBlogPostsQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const query = req.validatedQuery ?? {};
  const { limit = 15, offset = 0, q, category_id, exclude_id } = query;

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
