import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { isBlogPostInLocale, normalizeBlogLocale, withStoreBlogPostStats } from "../../../../../lib/blog";
import { BLOG_MODULE } from "../../../../../modules/blog";
import BlogModuleService from "../../../../../modules/blog/service";

// One published post. With `?locale=`, a post written for another locale is not found,
// so each article has a single URL in its own language.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);
  // Medusa moves a `locale` query parameter into req.locale, so read both.
  const requestedLocale = req.query.locale ?? req.locale;
  const locale = requestedLocale ? normalizeBlogLocale(requestedLocale) : null;

  const posts = await blogService.listBlogPosts({
    slug: req.params.slug,
    status: "published",
  });
  const post = posts[0];

  if (!post || (locale && !isBlogPostInLocale(post, locale))) {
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
