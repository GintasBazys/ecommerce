import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import sanitizeHtml from "sanitize-html";
import { BLOG_LOCALES } from "../../../../../lib/blog";
import { BLOG_MODULE } from "../../../../../modules/blog";
import BlogModuleService from "../../../../../modules/blog/service";
import { deleteBlogPostWorkflow } from "../../../../../workflows/delete-blog-post";
import { updateBlogPostWorkflow } from "../../../../../workflows/update-blog-post";

const sanitizeBlogContent = (content: string) => {
  return sanitizeHtml(content, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img"],
    allowedAttributes: {
      ...sanitizeHtml.defaults.allowedAttributes,
      img: ["src", "alt", "title", "width", "height", "data-file-id"],
    },
    allowedSchemes: ["http", "https"],
  });
};

const BlogLocaleSchema = z.enum(BLOG_LOCALES);

const BlogPostImageSchema = z.object({
  file_id: z.string().min(1),
  url: z.string().min(1),
});

export const PostAdminUpdateBlogPostSchema = z.object({
  title: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  excerpt: z.string().nullable().optional(),
  content_html: z.string().min(1).optional(),
  thumbnail: z.string().nullable().optional(),
  thumbnail_file_id: z.string().nullable().optional(),
  images: z.array(BlogPostImageSchema).optional(),
  deleted_inline_image_file_ids: z.array(z.string().min(1)).optional(),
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
  author_name: z.string().trim().max(120).nullable().optional(),
  locale: BlogLocaleSchema.nullable().optional(),
});

type PostAdminUpdateBlogPostBody = z.infer<typeof PostAdminUpdateBlogPostSchema>;

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const post = await blogService.retrieveBlogPost(req.params.id);
  const images = await blogService.listBlogPostImages({ post_id: req.params.id });

  res.status(200).json({ post: { ...post, images } });
}

export async function POST(req: MedusaRequest<PostAdminUpdateBlogPostBody>, res: MedusaResponse) {
  const parsedBody = PostAdminUpdateBlogPostSchema.safeParse(req.validatedBody ?? req.body);

  if (!parsedBody.success) {
    res.status(400).json({
      type: "invalid_data",
      message: "Invalid request body",
      errors: z.treeifyError(parsedBody.error),
    });
    return;
  }

  const body = parsedBody.data;
  const sanitizedContent = body.content_html ? sanitizeBlogContent(body.content_html) : undefined;
  const thumbnailFileIdProvided = Object.prototype.hasOwnProperty.call(body, "thumbnail_file_id");
  const imagesProvided = Object.prototype.hasOwnProperty.call(body, "images");

  const { result } = await updateBlogPostWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      title: body.title,
      slug: body.slug,
      excerpt: body.excerpt,
      content_html: sanitizedContent,
      thumbnail: body.thumbnail,
      thumbnail_file_id: body.thumbnail_file_id,
      images: body.images,
      deleted_inline_image_file_ids: body.deleted_inline_image_file_ids,
      status: body.status,
      published_at: body.published_at,
      category_id: body.category_id,
      author_name: body.author_name === "" ? null : body.author_name,
      locale: body.locale,
      thumbnail_file_id_provided: thumbnailFileIdProvided,
      images_provided: imagesProvided,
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
