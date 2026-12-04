import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260419044238 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "blog_post" add column if not exists "thumbnail_file_id" text null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_BLOG_POST_THUMBNAIL_FILE_ID" ON "blog_post" ("thumbnail_file_id") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_BLOG_POST_THUMBNAIL_FILE_ID";`);
    this.addSql(`alter table if exists "blog_post" drop column if exists "thumbnail_file_id";`);
  }

}
