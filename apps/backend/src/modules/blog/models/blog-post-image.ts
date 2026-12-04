import { model } from "@medusajs/framework/utils";

const BlogPostImage = model
  .define("blog_post_image", {
    id: model.id().primaryKey(),
    post_id: model.text(),
    file_id: model.text(),
    url: model.text(),
  })
  .indexes([
    {
      on: ["post_id"],
      name: "IDX_BLOG_POST_IMAGE_POST_ID",
    },
    {
      on: ["file_id"],
      name: "IDX_BLOG_POST_IMAGE_FILE_ID",
    },
  ]);

export default BlogPostImage;
