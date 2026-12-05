import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { BLOG_LOCALES } from "../../../../lib/blog";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";
import { createBlogCategoryWorkflow } from "../../../../workflows/create-blog-category";

export const GetAdminBlogCategoriesSchema = createFindParams().merge(
  z.object({
    q: z.string().optional(),
    is_active: z.preprocess(
      (val) => {
        if (val && typeof val === "string") {
          if (val === "true") {
            return true;
          }
          if (val === "false") {
            return false;
          }
        }
        return val;
      },
      z.boolean().optional()
    ),
  })
);

export const PostAdminCreateBlogCategorySchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().optional(),
  is_active: z.boolean().optional(),
  locale: z.enum(BLOG_LOCALES).nullable().optional(),
  sort_order: z.number().finite().optional(),
});

type GetAdminBlogCategoriesQuery = z.infer<typeof GetAdminBlogCategoriesSchema>;
type PostAdminCreateBlogCategoryBody = z.infer<typeof PostAdminCreateBlogCategorySchema>;

export async function GET(req: MedusaRequest<GetAdminBlogCategoriesQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const query = req.validatedQuery ?? {};
  const { limit = 15, offset = 0, q, is_active } = query;

  const filters: Record<string, unknown> = {};

  if (q) {
    filters.name = { $like: `%${q}%` };
  }

  if (typeof is_active === "boolean") {
    filters.is_active = is_active;
  }

  const [categories, count] = await blogService.listAndCountBlogCategories(filters, {
    take: limit,
    skip: offset,
    order: {
      sort_order: "ASC",
      name: "ASC",
    },
  });

  res.json({
    categories,
    count,
    limit,
    offset,
  });
}

export async function POST(req: MedusaRequest<PostAdminCreateBlogCategoryBody>, res: MedusaResponse) {
  const parsedBody = PostAdminCreateBlogCategorySchema.safeParse(req.validatedBody ?? req.body);

  if (!parsedBody.success) {
    res.status(400).json({
      type: "invalid_data",
      message: "Invalid request body",
      errors: z.treeifyError(parsedBody.error),
    });
    return;
  }

  const body = parsedBody.data;

  const { result } = await createBlogCategoryWorkflow(req.scope).run({
    input: {
      name: body.name,
      slug: body.slug,
      description: body.description,
      is_active: body.is_active,
      locale: body.locale,
      sort_order: body.sort_order,
    },
  });

  res.status(200).json(result);
}
