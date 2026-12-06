import { Migration } from "@medusajs/framework/mikro-orm/migrations";

// Drops per-locale blog content. Posts and categories written for a language other than English are
// soft-deleted first, so they do not reappear as English content once the locale column is gone.
export class Migration20261206170341 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`update "blog_post" set "deleted_at" = now() where "deleted_at" is null and "locale" is not null and "locale" <> 'en';`);
    this.addSql(`update "blog_post" set "category_id" = null where "category_id" in (select "id" from "blog_category" where "locale" is not null and "locale" <> 'en');`);
    this.addSql(`update "blog_category" set "deleted_at" = now() where "deleted_at" is null and "locale" is not null and "locale" <> 'en';`);

    this.addSql(`drop index if exists "IDX_BLOG_CATEGORY_LOCALE";`);
    this.addSql(`alter table if exists "blog_category" drop column if exists "locale";`);

    this.addSql(`drop index if exists "IDX_BLOG_POST_LOCALE";`);
    this.addSql(`alter table if exists "blog_post" drop column if exists "locale";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "blog_category" add column if not exists "locale" text null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_BLOG_CATEGORY_LOCALE" ON "blog_category" ("locale") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "blog_post" add column if not exists "locale" text null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_BLOG_POST_LOCALE" ON "blog_post" ("locale") WHERE deleted_at IS NULL;`);
  }

}
