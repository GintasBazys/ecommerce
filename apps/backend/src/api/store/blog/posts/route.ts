import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { blogLocaleFilter, toStoreBlogPostSummary } from "../../../../lib/blog";
import { normalizeContentLocale } from "../../../../lib/locale";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";

export const GetStoreBlogPostsSchema = createFindParams().merge(
  z.object({
    q: z.string().optional(),
    category_id: z.string().optional(),
    // Leaves one post out, for "keep reading" lists on an article page.
    exclude_id: z.string().optional(),
    locale: z.string().optional(),
  })
);

type GetStoreBlogPostsQuery = z.infer<typeof GetStoreBlogPostsSchema>;

// Published posts for one locale (plus posts shared by every locale), newest first, without the article body.
export async function GET(req: MedusaRequest<GetStoreBlogPostsQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const query = req.validatedQuery ?? {};
  const { limit = 15, offset = 0, q, category_id, exclude_id } = query;
  const locale = normalizeContentLocale(query.locale ?? req.locale);

  const filters: Record<string, unknown> = {
    status: "published",
    ...blogLocaleFilter(locale),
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

  res.status(200).json({
    posts: posts.map(toStoreBlogPostSummary),
    count,
    limit,
    offset,
  });
}
