import { Migration } from "@medusajs/framework/mikro-orm/migrations";

// Adds per-locale blog content, a post byline and category ordering.
export class Migration20261205151719 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table if exists "blog_category" add column if not exists "locale" text null, add column if not exists "sort_order" real not null default 0;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_BLOG_CATEGORY_LOCALE" ON "blog_category" ("locale") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "blog_post" add column if not exists "author_name" text null, add column if not exists "locale" text null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_BLOG_POST_LOCALE" ON "blog_post" ("locale") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_BLOG_CATEGORY_LOCALE";`);
    this.addSql(`alter table if exists "blog_category" drop column if exists "locale", drop column if exists "sort_order";`);

    this.addSql(`drop index if exists "IDX_BLOG_POST_LOCALE";`);
    this.addSql(`alter table if exists "blog_post" drop column if exists "author_name", drop column if exists "locale";`);
  }
}
