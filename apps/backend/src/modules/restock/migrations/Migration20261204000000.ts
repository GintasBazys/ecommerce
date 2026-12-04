import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261204000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`alter table if exists "restock_request" add column if not exists "client_ip_hash" text null;`)
    this.addSql(`alter table if exists "restock_request" drop constraint if exists "restock_request_status_check";`)
    this.addSql(`alter table if exists "restock_request" add constraint "restock_request_status_check" check("status" in ('pending', 'processing', 'review', 'completed'));`)
    // Declared by the model (and the snapshot) but missing from the initial migration.
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restock_request_deleted_at" ON "restock_request" ("deleted_at") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restock_request_email_created_at" ON "restock_request" ("email", "created_at") WHERE deleted_at IS NULL;`)
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restock_request_client_ip_hash_created_at" ON "restock_request" ("client_ip_hash", "created_at") WHERE deleted_at IS NULL;`)
    // Rate limiting now counts restock_request rows per email and per client.
    this.addSql(`drop table if exists "restock_rate_limit";`)
  }

  override async down(): Promise<void> {
    this.addSql(`create table if not exists "restock_rate_limit" ("key" text primary key, "window_start" timestamptz not null, "count" integer not null);`)
    this.addSql(`drop index if exists "IDX_restock_request_client_ip_hash_created_at";`)
    this.addSql(`drop index if exists "IDX_restock_request_email_created_at";`)
    this.addSql(`drop index if exists "IDX_restock_request_deleted_at";`)
    this.addSql(`alter table if exists "restock_request" drop constraint if exists "restock_request_status_check";`)
    this.addSql(`alter table if exists "restock_request" drop column if exists "client_ip_hash";`)
  }
}
