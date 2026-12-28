import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20261227114449 extends Migration {

  override async up(): Promise<void> {
    // Orders used to get a new invoice when they or the company details changed, and only stale rows until the next
    // download. Leave each order exactly one current invoice: the latest one, so its last issued number stays.
    this.addSql(`update "invoice" set "status" = case when "invoice"."id" = "current"."id" then 'latest' else 'stale' end, "updated_at" = now()
      from (
        select distinct on ("order_id") "id", "order_id" from "invoice" where "deleted_at" is null
        order by "order_id", ("status" = 'latest') desc, ("pdf_content" is not null) desc, "display_id" desc
      ) as "current"
      where "invoice"."order_id" = "current"."order_id" and "invoice"."deleted_at" is null
        and "invoice"."status" is distinct from (case when "invoice"."id" = "current"."id" then 'latest' else 'stale' end);`);
    this.addSql(`alter table if exists "invoice" drop constraint if exists "invoice_order_id_latest_unique";`);
    this.addSql(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_invoice_order_id_latest_unique" ON "invoice" ("order_id") WHERE status = 'latest' and deleted_at is null;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop index if exists "IDX_invoice_order_id_latest_unique";`);
  }

}
