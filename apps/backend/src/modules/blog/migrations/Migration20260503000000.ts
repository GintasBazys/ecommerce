import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260503000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "blog_post_image" ("id" text not null, "post_id" text not null, "file_id" text not null, "url" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "blog_post_image_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_blog_post_image_deleted_at" ON "blog_post_image" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_BLOG_POST_IMAGE_POST_ID" ON "blog_post_image" ("post_id") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_BLOG_POST_IMAGE_FILE_ID" ON "blog_post_image" ("file_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "blog_post_image" cascade;`);
  }
}
