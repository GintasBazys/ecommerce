import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";

export const GetStoreBlogPostsSchema = createFindParams().merge(
  z.object({
    q: z.string().optional(),
    category_id: z.string().optional(),
  })
);

type GetStoreBlogPostsQuery = z.infer<typeof GetStoreBlogPostsSchema>;

export async function GET(req: MedusaRequest<GetStoreBlogPostsQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const query = req.validatedQuery ?? {};
  const { limit = 15, offset = 0, q, category_id } = query;

  const filters: Record<string, unknown> = {
    status: "published",
  };

  if (q) {
    filters.title = { $like: `%${q}%` };
  }

  if (category_id) {
    filters.category_id = category_id;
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
    posts,
    count,
    limit,
    offset,
  });
}
