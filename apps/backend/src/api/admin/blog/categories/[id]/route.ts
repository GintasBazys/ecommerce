import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { BLOG_MODULE } from "../../../../../modules/blog";
import BlogModuleService from "../../../../../modules/blog/service";
import { deleteBlogCategoryWorkflow } from "../../../../../workflows/delete-blog-category";
import { updateBlogCategoryWorkflow } from "../../../../../workflows/update-blog-category";

export const PostAdminUpdateBlogCategorySchema = z.object({
  name: z.string().min(1).optional(),
  slug: z.string().min(1).optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
});

type PostAdminUpdateBlogCategoryBody = z.infer<typeof PostAdminUpdateBlogCategorySchema>;

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const category = await blogService.retrieveBlogCategory(req.params.id);

  res.status(200).json({ category });
}

export async function POST(req: MedusaRequest<PostAdminUpdateBlogCategoryBody>, res: MedusaResponse) {
  const { result } = await updateBlogCategoryWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      name: req.validatedBody.name,
      slug: req.validatedBody.slug,
      description: req.validatedBody.description,
      is_active: req.validatedBody.is_active,
    },
  });

  res.status(200).json(result);
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await deleteBlogCategoryWorkflow(req.scope).run({
    input: {
      id: req.params.id,
    },
  });

  res.status(200).json(result);
}
