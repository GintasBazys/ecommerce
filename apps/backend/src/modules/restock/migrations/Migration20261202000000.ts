import { Migration } from "@medusajs/framework/mikro-orm/migrations"

export class Migration20261202000000 extends Migration {
  override async up(): Promise<void> {
    this.addSql(`create table if not exists "restock_request" ("id" text primary key, "email" text not null, "variant_id" text not null, "sales_channel_id" text not null, "customer_id" text null, "status" text not null default 'pending', "attempts" integer not null default 0, "next_attempt_at" timestamptz null, "lease_until" timestamptz null, "claim_token" text null, "first_send_at" timestamptz null, "payload" jsonb null, "provider_id" text null, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null);`)
    this.addSql(`create unique index if not exists "IDX_restock_pending_unique" on "restock_request" ("email", "variant_id", "sales_channel_id") where "deleted_at" is null and "status" in ('pending', 'processing', 'review');`)
    this.addSql(`create index if not exists "IDX_restock_poll" on "restock_request" ("next_attempt_at", "created_at") where "deleted_at" is null and "status" in ('pending', 'processing');`)
    this.addSql(`create table if not exists "restock_rate_limit" ("key" text primary key, "window_start" timestamptz not null, "count" integer not null);`)
  }
  override async down(): Promise<void> {
    this.addSql(`drop table if exists "restock_rate_limit";`)
    this.addSql(`drop table if exists "restock_request";`)
  }
}
