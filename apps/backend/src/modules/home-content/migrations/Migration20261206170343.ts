import { Migration } from "@medusajs/framework/mikro-orm/migrations";

// Drops per-locale homepage content: banners for a language other than English and every SEO block but
// the English one are soft-deleted, leaving the single SEO block the storefront now shows.
export class Migration20261206170343 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`update "home_banner" set "deleted_at" = now() where "deleted_at" is null and "locale" is not null and "locale" <> 'en';`);
    this.addSql(`update "home_seo_block" set "deleted_at" = now() where "deleted_at" is null and "locale" <> 'en';`);

    this.addSql(`drop index if exists "IDX_HOME_BANNER_LOCALE";`);
    this.addSql(`alter table if exists "home_banner" drop column if exists "locale";`);

    this.addSql(`drop index if exists "IDX_HOME_SEO_BLOCK_LOCALE_UNIQUE";`);
    this.addSql(`alter table if exists "home_seo_block" drop column if exists "locale";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "home_banner" add column if not exists "locale" text null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_HOME_BANNER_LOCALE" ON "home_banner" ("locale") WHERE deleted_at IS NULL;`);

    this.addSql(`alter table if exists "home_seo_block" add column if not exists "locale" text not null default 'en';`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_HOME_SEO_BLOCK_LOCALE_UNIQUE" ON "home_seo_block" ("locale") WHERE deleted_at IS NULL;`);
  }

}
