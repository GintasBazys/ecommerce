import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { BLOG_MODULE } from "../../../../../modules/blog";
import BlogModuleService from "../../../../../modules/blog/service";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const blogService: BlogModuleService = req.scope.resolve(BLOG_MODULE);

  const posts = await blogService.listBlogPosts({
    slug: req.params.slug,
    status: "published",
  });

  if (!posts.length) {
    res.status(404).json({
      type: "not_found",
      message: "Blog post not found",
    });
    return;
  }

  res.status(200).json({
    post: posts[0],
  });
}
