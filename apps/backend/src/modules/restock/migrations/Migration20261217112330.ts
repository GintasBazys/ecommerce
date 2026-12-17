import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261217112330 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`alter table if exists "restock_request" add column if not exists "locale" text null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`alter table if exists "restock_request" drop column if exists "locale";`);
  }

}
