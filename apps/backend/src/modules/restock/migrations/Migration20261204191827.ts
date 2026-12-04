import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261204191827 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`drop index if exists "IDX_restock_request_email_created_at";`);
    this.addSql(`drop index if exists "IDX_restock_request_client_ip_hash_created_at";`);
    this.addSql(`alter table if exists "restock_request" drop column if exists "client_ip_hash";`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "restock_request" add column if not exists "client_ip_hash" text null;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restock_request_email_created_at" ON "restock_request" ("email", "created_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_restock_request_client_ip_hash_created_at" ON "restock_request" ("client_ip_hash", "created_at") WHERE deleted_at IS NULL;`);
  }

}
