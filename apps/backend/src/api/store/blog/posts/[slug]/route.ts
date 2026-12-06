import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { withStoreBlogPostStats } from "../../../../../lib/blog";
import { BLOG_MODULE } from "../../../../../modules/blog";
import BlogModuleService from "../../../../../modules/blog/service";

// One published post by slug.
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

  res.status(200).json({
    post: withStoreBlogPostStats(post),
  });
}
