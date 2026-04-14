import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import sanitizeHtml from "sanitize-html";
import { BLOG_MODULE } from "../../../../../modules/blog";
import BlogModuleService from "../../../../../modules/blog/service";
import { deleteBlogPostWorkflow } from "../../../../../workflows/delete-blog-post";
import { updateBlogPostWorkflow } from "../../../../../workflows/update-blog-post";

export const PostAdminUpdateBlogPostSchema = z.object({
  title: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  excerpt: z.string().nullable().optional(),
  content_html: z.string().min(1).optional(),
  thumbnail: z.string().nullable().optional(),
  status: z.enum(["draft", "published", "archived"]).optional(),
  published_at: z.preprocess(
    (val) => {
      if (!val) {
        return null;
      }

      if (typeof val === "string") {
        return new Date(val);
      }

      return val;
    },
    z.date().nullable().optional()
  ),
  category_id: z.string().nullable().optional(),
});

type PostAdminUpdateBlogPostBody = z.infer<typeof PostAdminUpdateBlogPostSchema>;

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const post = await blogService.retrieveBlogPost(req.params.id);

  res.status(200).json({ post });
}

export async function POST(req: MedusaRequest<PostAdminUpdateBlogPostBody>, res: MedusaResponse) {
  const sanitizedContent = req.validatedBody.content_html ? sanitizeHtml(req.validatedBody.content_html) : undefined;

  const { result } = await updateBlogPostWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      title: req.validatedBody.title,
      slug: req.validatedBody.slug,
      excerpt: req.validatedBody.excerpt,
      content_html: sanitizedContent,
      thumbnail: req.validatedBody.thumbnail,
      status: req.validatedBody.status,
      published_at: req.validatedBody.published_at,
      category_id: req.validatedBody.category_id,
    },
  });

  res.status(200).json(result);
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await deleteBlogPostWorkflow(req.scope).run({
    input: {
      id: req.params.id,
    },
  });

  res.status(200).json(result);
}
