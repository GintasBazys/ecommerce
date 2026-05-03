import { MedusaService } from "@medusajs/framework/utils";
import BlogCategory from "./models/blog-category";
import BlogPost from "./models/blog-post";
import BlogPostImage from "./models/blog-post-image";

class BlogModuleService extends MedusaService({
  BlogCategory,
  BlogPost,
  BlogPostImage,
}) {}

export default BlogModuleService;
