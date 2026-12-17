import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { applyTranslations } from "@medusajs/framework/utils";
import { withStoreBlogPostStats } from "../../../../../lib/blog";
import { BLOG_MODULE } from "../../../../../modules/blog";
import BlogModuleService from "../../../../../modules/blog/service";

// One published post by its slug, in the request's locale where translated. Localized slugs are resolved
// to the original one by the storefront first (GET /store/localized-handles).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);

  const [post] = await blogService.listBlogPosts(
    {
      slug: req.params.slug,
      status: "published",
    },
    { take: 1 }
  );

  if (!post) {
    res.status(404).json({
      type: "not_found",
      message: "Blog post not found",
    });
    return;
  }

  // Word count and reading time come from the body the shopper reads.
  await applyTranslations({ localeCode: req.locale, objects: [post], container: req.scope });

  res.status(200).json({
    post: withStoreBlogPostStats(post),
  });
}
