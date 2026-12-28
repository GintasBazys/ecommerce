import { model } from "@medusajs/framework/utils";

// "stale" is only on rows from when an order's invoice was replaced with a new number; nothing sets it any more.
enum InvoiceStatus {
  LATEST = "latest",
  STALE = "stale",
}

// An order has one invoice (the "latest" row). Its number and content are permanent once written.
export const Invoice = model
  .define("invoice", {
    id: model.id().primaryKey(),
    display_id: model.autoincrement(),
    order_id: model.text(),
    // The order's version when it was placed, which is what the invoice covers. Edits, returns and refunds add versions
    // later. It is 1, except for an order that staff made as a draft and edited before placing it.
    order_version: model.number().default(1),
    status: model.enum(InvoiceStatus).default(InvoiceStatus.LATEST),
    pdf_content: model.json().nullable(),
  })
  .indexes([
    {
      name: "IDX_invoice_order_id_latest_unique",
      on: ["order_id"],
      unique: true,
      where: "status = 'latest' and deleted_at is null",
    },
  ]);
