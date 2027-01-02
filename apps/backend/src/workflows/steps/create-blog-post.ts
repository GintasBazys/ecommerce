import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { BLOG_MODULE } from "../../modules/blog";
import BlogModuleService from "../../modules/blog/service";
import { assertOwnHandlesFree } from "../../lib/localized-handles";
import { sanitizeBlogContent } from "../../lib/blog";

export type CreateBlogPostStepInput = {
  title: string;
  slug: string;
  excerpt?: string | null;
  content_html: string;
  thumbnail?: string | null;
  thumbnail_file_id?: string | null;
  status?: "draft" | "published" | "archived";
  published_at?: Date | null;
  author_id?: string | null;
  author_name?: string | null;
  category_id?: string | null;
  images?: {
    file_id: string;
    url: string;
  }[];
  deleted_inline_image_file_ids?: string[];
};

export const createBlogPostStep = createStep(
  "create-blog-post",
  async (input: CreateBlogPostStepInput, { container }) => {
    await assertOwnHandlesFree(container, "blog_post", [{ handle: input.slug }]);

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    const { images: _images, deleted_inline_image_file_ids: _deletedInlineImageFileIds, ...postInput } = input;
    const post = await blogModuleService.createBlogPosts({
      ...postInput,
      content_html: sanitizeBlogContent(postInput.content_html),
    });
    return new StepResponse(post, post.id);
  },
  async (postId, { container }) => {
    if (!postId) {
      return;
    }

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    await blogModuleService.deleteBlogPosts(postId);
  }
);
