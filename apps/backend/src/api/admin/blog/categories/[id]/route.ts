import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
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
  sort_order: z.number().finite().optional(),
});

type PostAdminUpdateBlogCategoryBody = z.infer<typeof PostAdminUpdateBlogCategorySchema>;

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const category = await blogService.retrieveBlogCategory(req.params.id);

  res.status(200).json({ category });
}

export async function POST(req: AuthenticatedMedusaRequest<PostAdminUpdateBlogCategoryBody>, res: MedusaResponse) {
  const body = req.validatedBody;

  const { result } = await updateBlogCategoryWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      name: body.name,
      slug: body.slug,
      description: body.description,
      is_active: body.is_active,
      sort_order: body.sort_order,
    },
  });

  res.status(200).json(result);
}

export async function DELETE(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { result } = await deleteBlogCategoryWorkflow(req.scope).run({
    input: {
      id: req.params.id,
    },
  });

  res.status(200).json(result);
}
