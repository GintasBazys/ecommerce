import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { z } from "@medusajs/framework/zod";
import { createFindParams } from "@medusajs/medusa/api/utils/validators";
import { BLOG_MODULE } from "../../../../modules/blog";
import BlogModuleService from "../../../../modules/blog/service";

export const GetStoreBlogCategoriesSchema = createFindParams();

type GetStoreBlogCategoriesQuery = z.infer<typeof GetStoreBlogCategoriesSchema>;

export async function GET(req: MedusaRequest<GetStoreBlogCategoriesQuery>, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  const query = req.validatedQuery ?? {};
  const { limit = 15, offset = 0 } = query;

  const [categories, count] = await blogService.listAndCountBlogCategories(
    {
      is_active: true,
    },
    {
      take: limit,
      skip: offset,
      order: {
        created_at: "DESC",
      },
    }
  );

  res.status(200).json({
    categories,
    count,
    limit,
    offset,
  });
}
