import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261204000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table if exists "restock_request" drop constraint if exists "restock_request_status_check";`)
    this.addSql(`alter table if exists "restock_request" add constraint "restock_request_status_check" check("status" in ('pending', 'processing', 'review', 'completed'));`)
    // Declared by the model (and the snapshot) but missing from the initial migration.
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restock_request_deleted_at" ON "restock_request" ("deleted_at") WHERE deleted_at IS NULL;`)
    // The public route no longer keeps its own rate limit counter.
    this.addSql(`drop table if exists "restock_rate_limit";`)
  }

  override async down(): Promise<void> {
    this.addSql(`create table if not exists "restock_rate_limit" ("key" text primary key, "window_start" timestamptz not null, "count" integer not null);`)
    this.addSql(`drop index if exists "IDX_restock_request_deleted_at";`)
    this.addSql(`alter table if exists "restock_request" drop constraint if exists "restock_request_status_check";`)
  }
}
