import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217120000 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "localized_handle" ("id" text not null, "entity_type" text check ("entity_type" in ('product', 'product_category', 'blog_post', 'blog_category')) not null, "entity_id" text not null, "locale_code" text not null, "handle" text not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "localized_handle_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_localized_handle_deleted_at" ON "localized_handle" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_LOCALIZED_HANDLE_TYPE_LOCALE_HANDLE_UNIQUE" ON "localized_handle" ("entity_type", "locale_code", "handle") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_LOCALIZED_HANDLE_ENTITY_LOCALE_UNIQUE" ON "localized_handle" ("entity_id", "locale_code") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_LOCALIZED_HANDLE_TYPE_HANDLE" ON "localized_handle" ("entity_type", "handle") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "localized_handle" cascade;`);
  }

}
