import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";
import { createBlogPostWorkflow } from "../../../../workflows/create-blog-post";
import { BlogAuthorNameSchema, BlogPostImageSchema, BlogPublishedAtSchema } from "../validators";

export const GetAdminBlogPostsSchema = createFindParams().merge(
  z.object({
    q: z.string().optional(),
    status: z.enum(["draft", "published", "archived"]).optional(),
    category_id: z.string().optional(),
  })
);

export const PostAdminCreateBlogPostSchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1),
  excerpt: z.string().nullable().optional(),
  content_html: z.string().min(1),
  thumbnail: z.string().nullable().optional(),
  thumbnail_file_id: z.string().nullable().optional(),
  images: z.array(BlogPostImageSchema).optional(),
  deleted_inline_image_file_ids: z.array(z.string().min(1)).optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  published_at: BlogPublishedAtSchema,
  category_id: z.string().nullable().optional(),
  author_name: BlogAuthorNameSchema,
});

type GetAdminBlogPostsQuery = z.infer<typeof GetAdminBlogPostsSchema>;
type PostAdminCreateBlogPostBody = z.infer<typeof PostAdminCreateBlogPostSchema>;

export async function GET(req: MedusaRequest<GetAdminBlogPostsQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const query = req.validatedQuery ?? {};
  const { limit = 15, offset = 0, q, status, category_id } = query;

  const filters: Record<string, unknown> = {};

  if (q) {
    filters.title = { $like: `%${q}%` };
  }

  if (status) {
    filters.status = status;
  }

  if (category_id) {
    filters.category_id = category_id;
  }

  const [posts, count] = await blogService.listAndCountBlogPosts(filters, {
    take: limit,
    skip: offset,
    order: {
      created_at: "DESC",
    },
  });

  res.json({
    posts,
    count,
    limit,
    offset,
  });
}

export async function POST(req: MedusaRequest<PostAdminCreateBlogPostBody>, res: MedusaResponse) {
  const parsedBody = PostAdminCreateBlogPostSchema.safeParse(req.validatedBody ?? req.body);

  if (!parsedBody.success) {
    res.status(400).json({
      type: "invalid_data",
      message: "Invalid request body",
      errors: z.treeifyError(parsedBody.error),
    });
    return;
  }

  const body = parsedBody.data;

  const { result } = await createBlogPostWorkflow(req.scope).run({
    input: {
      title: body.title,
      slug: body.slug,
      excerpt: body.excerpt,
      content_html: body.content_html,
      thumbnail: body.thumbnail,
      thumbnail_file_id: body.thumbnail_file_id,
      images: body.images,
      deleted_inline_image_file_ids: body.deleted_inline_image_file_ids,
      status: body.status,
      published_at: body.published_at,
      category_id: body.category_id,
      author_name: body.author_name,
    },
  });

  res.status(200).json(result);
}
