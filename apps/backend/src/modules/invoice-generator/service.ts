import { MedusaService } from "@medusajs/framework/utils";
import { InferTypeOf, OrderDTO, OrderLineItemDTO } from "@medusajs/framework/types";
import PdfPrinter from "pdfmake/js/Printer";
import { InvoiceConfig } from "./models/invoice-config";
import { Invoice, InvoiceStatus } from "./models/invoice";
import { creditTotals } from "../../lib/credit-lines";

type GeneratePdfInput = {
  order: OrderDTO & {
    payment_status?: string | null;
    fulfillment_status?: string | null;
    payment_collections?: Array<{
      payment_providers?: Array<{ id?: string | null }>;
      payment_sessions?: Array<{ provider_id?: string | null }>;
      payments?: Array<{ provider_id?: string | null }>;
    }>;
  };
  items: Array<OrderLineItemDTO & {
    product_title?: string | null;
    variant_title?: string | null;
  }>;
  invoice_id: string;
};

type AddressLike = {
  first_name?: string | null;
  last_name?: string | null;
  company?: string | null;
  address_1?: string | null;
  address_2?: string | null;
  city?: string | null;
  province?: string | null;
  postal_code?: string | null;
  country_code?: string | null;
  phone?: string | null;
};

type InvoiceContentLike = {
  info?: {
    keywords?: unknown;
  };
};

const fonts = {
  Helvetica: {
    normal: "Helvetica",
    bold: "Helvetica-Bold",
    italics: "Helvetica-Oblique",
    bolditalics: "Helvetica-BoldOblique",
  },
};

const printer = new PdfPrinter(fonts, undefined, {
  resolve: () => undefined,
  resolved: async () => undefined,
});

const brand = "#21387a";
const brandSoft = "#e8eefc";
const ink = "#191f2e";
const muted = "#697386";
const border = "#dfe3ea";
const panel = "#f7f9fc";
const panelStrong = "#f1f4f8";
const invoiceTemplateVersion = "invoice-template-v3";

function normalizeDate(value?: string | Date | null) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat("en-GB", {
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(new Date(value));
}

function normalizeStatus(value?: string | null) {
  if (!value) {
    return "-";
  }

  return value.replace(/[_-]+/g, " ").replace(/\b\w/g, (character) => character.toUpperCase());
}

function normalizeProviderName(value?: string | null) {
  if (!value) {
    return null;
  }

  const parts = value
    .replace(/^pp_/, "")
    .split(/[_-]+/)
    .filter((part, index, allParts) => part && part !== allParts[index - 1]);

  return normalizeStatus(parts.join(" "));
}

function uniqueValues(values: Array<string | null | undefined>) {
  return [...new Set(values.filter(Boolean))] as string[];
}

function paymentMethod(order: GeneratePdfInput["order"]) {
  const methods = uniqueValues(
    (order.payment_collections || []).flatMap((collection) => [
      ...(collection.payments || []).map((payment) => normalizeProviderName(payment.provider_id)),
      ...(collection.payment_sessions || []).map((session) => normalizeProviderName(session.provider_id)),
      ...(collection.payment_providers || []).map((provider) => normalizeProviderName(provider.id)),
    ])
  );

  return methods.length ? methods.join(", ") : "-";
}

function shippingOption(order: GeneratePdfInput["order"]) {
  const methods = uniqueValues((order.shipping_methods || []).map((method) => method.name));

  return methods.length ? methods.join(", ") : "-";
}

function compactLine(parts: Array<string | undefined | null>) {
  return parts.map((part) => part?.trim()).filter(Boolean).join(", ");
}

function addressLines(address?: AddressLike | null, email?: string | null) {
  if (!address) {
    return ["Not provided"];
  }

  const lines = [
    compactLine([address.first_name, address.last_name]),
    address.company,
    address.address_1,
    address.address_2,
    compactLine([address.city, address.province, address.postal_code]),
    address.country_code,
    address.phone,
    email,
  ].filter(Boolean);

  return lines.length ? lines : ["Not provided"];
}

function isCurrentInvoiceContent(content: unknown): content is Record<string, unknown> {
  if (!content || typeof content !== "object") {
    return false;
  }

  const invoiceContent = content as InvoiceContentLike;
  return invoiceContent.info?.keywords === invoiceTemplateVersion;
}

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
      company_name: "Medusa Commerce",
      company_address: "Company address",
      company_phone: "+370 000 00000",
      company_email: "hello@example.com",
      company_logo: null,
      notes: "Thank you for your business.",
    });
  }

  private formatAmount(amount?: unknown, currency?: string | null) {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: (currency || "EUR").toUpperCase(),
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(Number(amount || 0));
  }

  private async imageUrlToBase64(url: string) {
    const normalizedUrl = url.startsWith("/")
      ? `${(process.env.MEDUSA_BACKEND_URL || "http://localhost:9000").replace(/\/$/, "")}${url}`
      : url;
    const response = await fetch(normalizedUrl);

    if (!response.ok) {
      return null;
    }

    const arrayBuffer = await response.arrayBuffer();
    const mimeType = response.headers.get("content-type") || "image/png";
    return `data:${mimeType};base64,${Buffer.from(arrayBuffer).toString("base64")}`;
  }

  private buildInvoiceNumber(invoice: InferTypeOf<typeof Invoice>) {
    return `INV-${String(invoice.display_id).padStart(6, "0")}`;
  }

  private async createInvoiceContent(input: GeneratePdfInput, invoice: InferTypeOf<typeof Invoice>) {
    const config = await this.ensureInvoiceConfig();
    const invoiceNumber = this.buildInvoiceNumber(invoice);
    const logo = config?.company_logo ? await this.imageUrlToBase64(config.company_logo) : null;
    const currency = input.order.currency_code;
    const items = input.items || [];
    const credits = creditTotals(input.order.credit_lines);
    const creditRows = [
      { label: "Gift cards", amount: credits.gift_cards },
      { label: "Store credit", amount: credits.store_credit },
    ]
      .filter(({ amount }) => amount > 0)
      .map(({ label, amount }) => [
        { text: label, style: "totalLabel" },
        { text: `-${this.formatAmount(amount, currency)}`, style: "totalValue" },
      ]);

    const itemRows = items.map((item) => [
      {
        stack: [
          { text: item.product_title || item.title || "Order item", style: "tableTitle" },
          { text: item.variant_title || "Standard option", style: "tableMeta" },
        ],
      },
      { text: String(item.quantity || 0), style: "tableCell", alignment: "center" },
      { text: this.formatAmount(item.unit_price, currency), style: "tableCell", alignment: "right" },
      { text: this.formatAmount(item.total ?? item.unit_price, currency), style: "tableCell", alignment: "right" },
    ]);

    return {
      info: {
        title: invoiceNumber,
        subject: "Order invoice",
        keywords: invoiceTemplateVersion,
      },
      pageSize: "A4",
      pageMargins: [40, 42, 40, 48],
      defaultStyle: {
        font: "Helvetica",
        color: ink,
      },
      content: [
        {
          columns: [
            {
              width: "*",
              stack: [
                ...(logo
                  ? [
                      {
                        image: logo,
                        fit: [96, 44],
                        margin: [0, 0, 0, 10],
                      },
                    ]
                  : []),
                { text: config?.company_name || "Medusa Commerce", style: "companyName" },
                { text: config?.company_email || "hello@example.com", style: "muted" },
              ],
            },
            {
              width: 210,
              stack: [
                { text: "INVOICE", style: "invoiceTitle", alignment: "right" },
                { text: "Order invoice", style: "muted", alignment: "right", margin: [0, 4, 0, 12] },
                {
                  table: {
                    widths: [92, "*"],
                    body: [
                      [{ text: "Invoice", style: "summaryLabel" }, { text: invoiceNumber, style: "summaryValue" }],
                      [{ text: "Order", style: "summaryLabel" }, { text: `#${input.order.display_id || input.order.id}`, style: "summaryValue" }],
                      [{ text: "Issued", style: "summaryLabel" }, { text: normalizeDate(invoice.created_at), style: "summaryValue" }],
                    ],
                  },
                  layout: "summaryLayout",
                },
              ],
            },
          ],
        },
        {
          margin: [0, 28, 0, 0],
          table: {
            widths: ["*", "*", "*"],
            body: [
              [
                { text: "Payment", style: "statLabel" },
                { text: "Shipping", style: "statLabel" },
                { text: "Order date", style: "statLabel" },
              ],
              [
                { text: paymentMethod(input.order), style: "statValue" },
                { text: shippingOption(input.order), style: "statValue" },
                { text: normalizeDate(input.order.created_at), style: "statValue" },
              ],
            ],
          },
          layout: "panelLayout",
        },
        {
          columns: [
            {
              width: "*",
              stack: [
                { text: "BILL TO", style: "sectionEyebrow" },
                ...addressLines(input.order.billing_address, input.order.email).map((line) => ({ text: line, style: "addressLine" })),
              ],
              margin: [0, 28, 12, 0],
            },
            {
              width: "*",
              stack: [
                { text: "SHIP TO", style: "sectionEyebrow" },
                ...addressLines(input.order.shipping_address, input.order.email).map((line) => ({ text: line, style: "addressLine" })),
              ],
              margin: [12, 28, 0, 0],
            },
          ],
        },
        { text: "Items in this order", style: "sectionTitle", margin: [0, 30, 0, 10] },
        {
          table: {
            headerRows: 1,
            widths: ["*", 56, 92, 92],
            body: [
              [
                { text: "Item", style: "tableHeader" },
                { text: "Qty", style: "tableHeader", alignment: "center" },
                { text: "Unit", style: "tableHeader", alignment: "right" },
                { text: "Total", style: "tableHeader", alignment: "right" },
              ],
              ...itemRows,
            ],
          },
          layout: "itemsLayout",
        },
        {
          columns: [
            {
              width: "*",
              stack: [
                { text: "Company details", style: "sectionEyebrow" },
                { text: config?.company_address || "Company address", style: "addressLine" },
                { text: config?.company_phone || "", style: "addressLine" },
                ...(config?.notes ? [{ text: config.notes, style: "notes", margin: [0, 18, 20, 0] }] : []),
              ],
              margin: [0, 28, 20, 0],
            },
            {
              width: 220,
              table: {
                widths: ["*", "auto"],
                body: [
                  [{ text: "Subtotal", style: "totalLabel" }, { text: this.formatAmount(input.order.subtotal, currency), style: "totalValue" }],
                  [{ text: "Shipping", style: "totalLabel" }, { text: this.formatAmount(input.order.shipping_total, currency), style: "totalValue" }],
                  [{ text: "Tax", style: "totalLabel" }, { text: this.formatAmount(input.order.tax_total, currency), style: "totalValue" }],
                  [{ text: "Discount", style: "totalLabel" }, { text: `-${this.formatAmount(input.order.discount_total, currency)}`, style: "totalValue" }],
                  ...creditRows,
                  [{ text: "Total", style: "grandTotalLabel" }, { text: this.formatAmount(input.order.total, currency), style: "grandTotalValue" }],
                ],
              },
              layout: "totalsLayout",
              margin: [0, 28, 0, 0],
            },
          ],
        },
        { text: "This document serves as a payment receipt and invoice for the completed order above.", style: "footer" },
      ],
      styles: {
        companyName: { fontSize: 18, bold: true, color: ink, margin: [0, 0, 0, 4] },
        invoiceTitle: { fontSize: 28, bold: true, color: brand, characterSpacing: 1.2 },
        muted: { fontSize: 9, color: muted },
        summaryLabel: { fontSize: 8, color: muted, bold: true, margin: [8, 5, 4, 5] },
        summaryValue: { fontSize: 9, color: ink, bold: true, alignment: "right", margin: [4, 5, 8, 5] },
        statLabel: { fontSize: 8, color: muted, bold: true, alignment: "center", margin: [0, 6, 0, 6] },
        statValue: { fontSize: 10, color: ink, bold: true, alignment: "center", margin: [0, 5, 0, 5] },
        sectionEyebrow: { fontSize: 8, color: brand, bold: true, characterSpacing: 0.8, margin: [0, 0, 0, 8] },
        sectionTitle: { fontSize: 16, color: ink, bold: true },
        addressLine: { fontSize: 9, color: muted, lineHeight: 1.3, margin: [0, 0, 0, 2] },
        tableHeader: { fontSize: 8, color: muted, bold: true, margin: [8, 8, 8, 8] },
        tableTitle: { fontSize: 9, color: ink, bold: true, margin: [8, 7, 8, 2] },
        tableMeta: { fontSize: 8, color: muted, margin: [8, 0, 8, 7] },
        tableCell: { fontSize: 9, color: ink, margin: [8, 8, 8, 8] },
        notes: { fontSize: 9, color: muted, italics: true, lineHeight: 1.35 },
        totalLabel: { fontSize: 9, color: muted, margin: [10, 6, 10, 6] },
        totalValue: { fontSize: 9, color: ink, alignment: "right", margin: [10, 6, 10, 6] },
        grandTotalLabel: { fontSize: 11, color: ink, bold: true, margin: [10, 9, 10, 9] },
        grandTotalValue: { fontSize: 12, color: ink, bold: true, alignment: "right", margin: [10, 9, 10, 9] },
        footer: { fontSize: 8, color: muted, alignment: "center", margin: [0, 32, 0, 0] },
      },
      layouts: {
        summaryLayout: {
          fillColor: () => panel,
          hLineColor: () => border,
          vLineColor: () => border,
          hLineWidth: () => 0.6,
          vLineWidth: () => 0.6,
        },
        panelLayout: {
          fillColor: (rowIndex: number) => (rowIndex === 0 ? panelStrong : panel),
          hLineColor: () => border,
          vLineColor: () => border,
          hLineWidth: () => 0.7,
          vLineWidth: () => 0.7,
        },
        itemsLayout: {
          fillColor: (rowIndex: number) => (rowIndex === 0 ? brandSoft : rowIndex % 2 === 0 ? panel : null),
          hLineColor: () => border,
          vLineColor: () => border,
          hLineWidth: () => 0.6,
          vLineWidth: () => 0.3,
        },
        totalsLayout: {
          fillColor: (rowIndex: number) => (rowIndex === 4 ? panelStrong : rowIndex % 2 === 0 ? panel : null),
          hLineColor: () => border,
          vLineColor: () => border,
          hLineWidth: () => 0.6,
          vLineWidth: () => 0.3,
        },
      },
    };
  }

  async generatePdf(input: GeneratePdfInput) {
    const invoice = await this.retrieveInvoice(input.invoice_id);
    const content = (isCurrentInvoiceContent(invoice.pdf_content)
      ? invoice.pdf_content
      : await this.createInvoiceContent(input, invoice)) as Record<string, unknown>;

    if (!isCurrentInvoiceContent(invoice.pdf_content)) {
      await this.updateInvoices({
        id: invoice.id,
        pdf_content: content,
      });
    }

    const pdfDoc = await printer.createPdfKitDocument(content);
    const chunks: Buffer[] = [];

    return await new Promise<Buffer>((resolve, reject) => {
      pdfDoc.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
      pdfDoc.on("end", () => resolve(Buffer.concat(chunks)));
      pdfDoc.on("error", reject);
      pdfDoc.end();
    });
  }
}

export default InvoiceGeneratorService;
