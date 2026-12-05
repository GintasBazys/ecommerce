import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { BLOG_MODULE } from "../../modules/blog";
import BlogModuleService from "../../modules/blog/service";

export type UpdateBlogCategoryStepInput = {
  id: string;
  name?: string;
  slug?: string;
  description?: string | null;
  is_active?: boolean;
  locale?: string | null;
  sort_order?: number;
};

export const updateBlogCategoryStep = createStep(
  "update-blog-category",
  async (input: UpdateBlogCategoryStepInput, { container }) => {
    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    const original = await blogModuleService.retrieveBlogCategory(input.id);
    const category = await blogModuleService.updateBlogCategories(input);

    return new StepResponse(category, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const blogModuleService: BlogModuleService = container.resolve(BLOG_MODULE);
    await blogModuleService.updateBlogCategories({
      id: original.id,
      name: original.name,
      slug: original.slug,
      description: original.description,
      is_active: original.is_active,
      locale: original.locale,
      sort_order: original.sort_order,
    });
  }
);
