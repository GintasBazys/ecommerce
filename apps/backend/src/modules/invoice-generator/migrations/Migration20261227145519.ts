import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227145519 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "invoice" add column if not exists "order_version" integer not null default 1;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "invoice" drop column if exists "order_version";`);
  }

}
