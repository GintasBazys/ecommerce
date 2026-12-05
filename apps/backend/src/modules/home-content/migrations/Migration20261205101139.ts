import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261205101139 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "home_banner" ("id" text not null, "placement" text check ("placement" in ('hero', 'hero_side', 'promo')) not null, "locale" text null, "title" text not null, "subtitle" text null, "alt_text" text not null, "link_url" text not null, "image_url" text not null, "image_file_id" text not null, "mobile_image_url" text null, "mobile_image_file_id" text null, "is_active" boolean not null default true, "starts_at" timestamptz null, "ends_at" timestamptz null, "sort_order" real not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "home_banner_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_home_banner_deleted_at" ON "home_banner" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_HOME_BANNER_PLACEMENT" ON "home_banner" ("placement") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_HOME_BANNER_LOCALE" ON "home_banner" ("locale") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_HOME_BANNER_ACTIVE" ON "home_banner" ("is_active") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_HOME_BANNER_SORT_ORDER" ON "home_banner" ("sort_order") WHERE deleted_at IS NULL;`);

    this.addSql(`create table if not exists "home_seo_block" ("id" text not null, "locale" text not null, "heading" text not null, "content_html" text not null, "is_active" boolean not null default true, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "home_seo_block_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_home_seo_block_deleted_at" ON "home_seo_block" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_HOME_SEO_BLOCK_LOCALE_UNIQUE" ON "home_seo_block" ("locale") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "home_banner" cascade;`);

    this.addSql(`drop table if exists "home_seo_block" cascade;`);
  }

}
