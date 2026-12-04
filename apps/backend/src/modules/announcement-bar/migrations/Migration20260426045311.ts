import { Migration } from "@medusajs/framework/mikro-orm/migrations";

export class Migration20260426045311 extends Migration {

  override async up(): Promise<void> {
    this.addSql(`create table if not exists "announcement_message" ("id" text not null, "message" text not null, "link_url" text null, "is_active" boolean not null default true, "starts_at" timestamptz null, "ends_at" timestamptz null, "sort_order" real not null default 0, "created_at" timestamptz not null default now(), "updated_at" timestamptz not null default now(), "deleted_at" timestamptz null, constraint "announcement_message_pkey" primary key ("id"));`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_announcement_message_deleted_at" ON "announcement_message" ("deleted_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ANNOUNCEMENT_MESSAGE_ACTIVE" ON "announcement_message" ("is_active") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ANNOUNCEMENT_MESSAGE_SORT_ORDER" ON "announcement_message" ("sort_order") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ANNOUNCEMENT_MESSAGE_STARTS_AT" ON "announcement_message" ("starts_at") WHERE deleted_at IS NULL;`);
    this.addSql(`CREATE INDEX IF NOT EXISTS "IDX_ANNOUNCEMENT_MESSAGE_ENDS_AT" ON "announcement_message" ("ends_at") WHERE deleted_at IS NULL;`);
  }

  override async down(): Promise<void> {
    this.addSql(`drop table if exists "announcement_message" cascade;`);
  }

}
