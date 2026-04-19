import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { BLOG_MODULE } from "../../modules/blog";
import BlogModuleService from "../../modules/blog/service";

export type DeleteBlogPostStepInput = {
  id: string;
};

export const deleteBlogPostStep = createStep(
  "delete-blog-post",
  async (input: DeleteBlogPostStepInput, { container }) => {
    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    const original = await blogModuleService.retrieveBlogPost(input.id);
    await blogModuleService.deleteBlogPosts(input.id);
    return new StepResponse({ id: input.id, deleted: true }, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    await blogModuleService.createBlogPosts({
      id: original.id,
      title: original.title,
      slug: original.slug,
      excerpt: original.excerpt,
      content_html: original.content_html,
      thumbnail: original.thumbnail,
      thumbnail_file_id: original.thumbnail_file_id,
      status: original.status,
      published_at: original.published_at,
      author_id: original.author_id,
      category_id: original.category_id,
    });
  }
);
