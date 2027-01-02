import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { BLOG_MODULE } from "../../modules/blog";
import BlogModuleService from "../../modules/blog/service";
import { assertOwnHandlesFree } from "../../lib/localized-handles";
import { sanitizeBlogContent } from "../../lib/blog";

export type UpdateBlogPostStepInput = {
  id: string;
  title?: string;
  slug?: string;
  excerpt?: string | null;
  content_html?: string;
  thumbnail?: string | null;
  thumbnail_file_id?: string | null;
  status?: "draft" | "published" | "archived";
  published_at?: Date | null;
  author_name?: string | null;
  category_id?: string | null;
  images?: {
    file_id: string;
    url: string;
  }[];
  deleted_inline_image_file_ids?: string[];
};

export const updateBlogPostStep = createStep(
  "update-blog-post",
  async (input: UpdateBlogPostStepInput, { container }) => {
    await assertOwnHandlesFree(container, "blog_post", [{ id: input.id, handle: input.slug }]);

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    const { images: _images, deleted_inline_image_file_ids: _deletedInlineImageFileIds, ...postInput } = input;
    const original = await blogModuleService.retrieveBlogPost(input.id);
    const post = await blogModuleService.updateBlogPosts({
      ...postInput,
      ...(postInput.content_html !== undefined ? { content_html: sanitizeBlogContent(postInput.content_html) } : {}),
    });

    return new StepResponse(post, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    await blogModuleService.updateBlogPosts({
      id: original.id,
      title: original.title,
      slug: original.slug,
      excerpt: original.excerpt,
      content_html: original.content_html,
      thumbnail: original.thumbnail,
      thumbnail_file_id: original.thumbnail_file_id,
      status: original.status,
      published_at: original.published_at,
      author_name: original.author_name,
      category_id: original.category_id,
    });
  }
);
