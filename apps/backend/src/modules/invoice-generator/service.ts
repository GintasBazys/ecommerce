import { EntityManager } from "@medusajs/framework/mikro-orm/knex";
import { InjectManager, InjectTransactionManager, MedusaContext, MedusaService } from "@medusajs/framework/utils";
import { Context, InferTypeOf } from "@medusajs/framework/types";
import { InvoiceConfig } from "./models/invoice-config";
import { Invoice } from "./models/invoice";
import { STORE_NAME } from "../../lib/shop";

type InvoiceRow = InferTypeOf<typeof Invoice>;

class InvoiceGeneratorService extends MedusaService({
  InvoiceConfig,
  Invoice,
}) {
  async ensureInvoiceConfig() {
    const [existing] = await this.listInvoiceConfigs();

    if (existing) {
      return existing;
    }

    return await this.createInvoiceConfigs({
      company_name: STORE_NAME,
      company_address: "Company address",
      company_phone: "+370 000 00000",
      company_email: "hello@example.com",
      company_logo: null,
      notes: "Thank you for your business.",
    });
  }

  /**
   * The order's invoice, created with the next number on the first call. The lock makes simultaneous calls (the
   * confirmation email and a download) share one invoice without using up a second number.
   */
  @InjectManager()
  async getOrderInvoice(orderId: string, orderVersion?: number, @MedusaContext() sharedContext: Context<EntityManager> = {}): Promise<InvoiceRow> {
    return await this.getOrderInvoice_(orderId, orderVersion, sharedContext);
  }

  @InjectTransactionManager()
  protected async getOrderInvoice_(
    orderId: string,
    orderVersion?: number,
    @MedusaContext() sharedContext: Context<EntityManager> = {}
  ): Promise<InvoiceRow> {
    await sharedContext.transactionManager!.execute("select pg_advisory_xact_lock(hashtextextended(?, 0))", [`invoice:${orderId}`]);

    const [existing] = await this.listInvoices({ order_id: orderId, status: "latest" }, {}, sharedContext);
    return existing ?? (await this.createInvoices({ order_id: orderId, order_version: orderVersion }, sharedContext));
  }

  /** Writes the invoice's content unless it already has some (an issued invoice never changes), and returns the invoice. */
  @InjectManager()
  async storeContentOnce(
    invoiceId: string,
    content: Record<string, unknown>,
    @MedusaContext() sharedContext: Context<EntityManager> = {}
  ): Promise<InvoiceRow> {
    const [invoice] = await sharedContext.manager!.execute<InvoiceRow[]>(
      "update invoice set pdf_content = coalesce(pdf_content, ?::jsonb), updated_at = now() where id = ? returning *",
      [JSON.stringify(content), invoiceId]
    );
    return invoice;
  }
}

export default InvoiceGeneratorService;
