import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { blogLocaleFilter, withStoreBlogPostStats } from "../../../../../lib/blog";
import { normalizeContentLocale } from "../../../../../lib/locale";
import { BLOG_MODULE } from "../../../../../modules/blog";
import BlogModuleService from "../../../../../modules/blog/service";

// One published post for a locale (`?locale=lt`, else the request locale, else en), like the list
// routes. A post written for another locale is not found, so each article has a single URL.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  // Medusa moves a `locale` query parameter into req.locale, so read both.
  const locale = normalizeContentLocale(req.query.locale ?? req.locale);

  const [post] = await blogService.listBlogPosts(
    {
      slug: req.params.slug,
      status: "published",
      ...blogLocaleFilter(locale),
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

  res.status(200).json({
    post: withStoreBlogPostStats(post),
  });
}
