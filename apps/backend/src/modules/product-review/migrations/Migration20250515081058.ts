import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20250515081058 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "product_rating" ("id" text not null, "average_rating" real not null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "product_rating_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_product_rating_deleted_at" ON "product_rating" (deleted_at) WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "product_rating" cascade;`);
  }

}
