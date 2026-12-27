import type { InferTypeOf, OrderDTO, OrderLineItemDTO } from "@medusajs/framework/types";
import { creditTotals } from "../../lib/credit-lines";
import { SHOP_LANGUAGES, type ShopLocale, toShopLocale } from "../../lib/locales";
import { toNumber } from "../../lib/query-values";
import { SHOP_TIME_ZONE } from "../../lib/time-zone";
import { colors } from "./invoice-pdf";
import { invoiceText, type InvoiceText } from "./invoice-text";
import type { Invoice } from "./models/invoice";
import type { InvoiceConfig } from "./models/invoice-config";

type InvoiceRow = InferTypeOf<typeof Invoice>;

export type InvoiceContentInput = {
  /** As it was placed: at the invoice's order_version. */
  order: OrderDTO & {
    /** The language the order was placed in ("lt-LT"); the invoice is written in it. */
    locale?: string | null;
    payment_status?: string | null;
    fulfillment_status?: string | null;
    payment_collections?: Array<{
      payment_providers?: Array<{ id?: string | null }>;
      payment_sessions?: Array<{ provider_id?: string | null }>;
      payments?: Array<{ provider_id?: string | null }>;
    }>;
  };
  config: Omit<InferTypeOf<typeof InvoiceConfig>, "company_logo">;
  /** The company logo as a PNG or JPEG data URL (src/lib/invoice-logo.ts). */
  logo: string | null;
  invoice: Pick<InvoiceRow, "display_id" | "created_at">;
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

const { brand, ink, muted } = colors;

function normalizeDate(value: string | Date | null | undefined, locale: ShopLocale) {
  if (!value) {
    return "-";
  }

  return new Intl.DateTimeFormat(SHOP_LANGUAGES[locale], {
    year: "numeric",
    month: "short",
    day: "2-digit",
    timeZone: SHOP_TIME_ZONE,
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

function paymentMethod(order: InvoiceContentInput["order"]) {
  const methods = uniqueValues(
    (order.payment_collections || []).flatMap((collection) => [
      ...(collection.payments || []).map((payment) => normalizeProviderName(payment.provider_id)),
      ...(collection.payment_sessions || []).map((session) => normalizeProviderName(session.provider_id)),
      ...(collection.payment_providers || []).map((provider) => normalizeProviderName(provider.id)),
    ])
  );

  return methods.length ? methods.join(", ") : "-";
}

function shippingOption(order: InvoiceContentInput["order"]) {
  const methods = uniqueValues((order.shipping_methods || []).map((method) => method.name));

  return methods.length ? methods.join(", ") : "-";
}

function compactLine(parts: Array<string | undefined | null>) {
  return parts.map((part) => part?.trim()).filter(Boolean).join(", ");
}

function unitPriceBeforeTax(item: OrderLineItemDTO) {
  const quantity = toNumber(item.quantity);
  return item.subtotal != null && quantity > 0 ? toNumber(item.subtotal) / quantity : item.unit_price;
}

function addressLines(text: InvoiceText, address?: AddressLike | null, email?: string | null) {
  if (!address) {
    return [text.notProvided];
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

  return lines.length ? lines : [text.notProvided];
}

function formatAmount(amount: unknown, currency: string | null | undefined, locale: ShopLocale) {
  return new Intl.NumberFormat(SHOP_LANGUAGES[locale], {
    style: "currency",
    currency: (currency || "EUR").toUpperCase(),
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

/** What an invoice says and looks like, as the pdfmake document that is stored with it and printed by invoice-pdf.ts. */
export function buildInvoiceContent({ order, config, logo, invoice }: InvoiceContentInput): Record<string, unknown> {
  const invoiceNumber = `INV-${String(invoice.display_id).padStart(6, "0")}`;
  const currency = order.currency_code;
  const locale = toShopLocale(order.locale);
  const text = invoiceText(locale);
  const amount = (value: unknown) => formatAmount(value, currency, locale);
  const discount = toNumber(order.discount_subtotal);
  const discountRows =
    discount > 0
      ? [[{ text: text.discount, style: "totalLabel" }, { text: `-${amount(discount)}`, style: "totalValue" }]]
      : [];
  const credits = creditTotals(order.credit_lines);
  const creditRows = [
    { label: text.giftCards, value: credits.gift_cards },
    { label: text.storeCredit, value: credits.store_credit },
  ]
    .filter(({ value }) => value > 0)
    .map(({ label, value }) => [
      { text: label, style: "totalLabel" },
      { text: `-${amount(value)}`, style: "totalValue" },
    ]);

  // Items, shipping and discounts are listed before tax, so with the tax row they add up to the total. Medusa's
  // "subtotal" also has shipping in it, and its other *_total amounts include tax.
  const itemRows = (order.items || []).map((item) => [
    {
      stack: [
        { text: item.product_title || item.title || text.itemFallback, style: "tableTitle" },
        { text: item.variant_title || text.variantFallback, style: "tableMeta" },
      ],
    },
    { text: String(item.quantity || 0), style: "tableCell", alignment: "center" },
    { text: amount(unitPriceBeforeTax(item)), style: "tableCell", alignment: "right" },
    { text: amount(item.subtotal ?? item.unit_price), style: "tableCell", alignment: "right" },
  ]);

  return {
    info: {
      title: invoiceNumber,
      subject: text.documentSubject,
    },
    language: locale,
    pageSize: "A4",
    pageMargins: [40, 42, 40, 48],
    defaultStyle: {
      font: "Roboto",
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
              { text: config.company_name, style: "companyName" },
              { text: config.company_email, style: "muted" },
            ],
          },
          {
            width: 240,
            stack: [
              { text: text.title, style: "invoiceTitle", alignment: "right" },
              { text: text.subtitle, style: "muted", alignment: "right", margin: [0, 4, 0, 12] },
              {
                table: {
                  widths: [92, "*"],
                  body: [
                    [{ text: text.invoice, style: "summaryLabel" }, { text: invoiceNumber, style: "summaryValue" }],
                    [{ text: text.order, style: "summaryLabel" }, { text: `#${order.display_id || order.id}`, style: "summaryValue" }],
                    [{ text: text.issued, style: "summaryLabel" }, { text: normalizeDate(invoice.created_at, locale), style: "summaryValue" }],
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
              { text: text.payment, style: "statLabel" },
              { text: text.shipping, style: "statLabel" },
              { text: text.orderDate, style: "statLabel" },
            ],
            [
              { text: paymentMethod(order), style: "statValue" },
              { text: shippingOption(order), style: "statValue" },
              { text: normalizeDate(order.created_at, locale), style: "statValue" },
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
              { text: text.billTo, style: "sectionEyebrow" },
              ...addressLines(text, order.billing_address, order.email).map((line) => ({ text: line, style: "addressLine" })),
            ],
            margin: [0, 28, 12, 0],
          },
          {
            width: "*",
            stack: [
              { text: text.shipTo, style: "sectionEyebrow" },
              ...addressLines(text, order.shipping_address, order.email).map((line) => ({ text: line, style: "addressLine" })),
            ],
            margin: [12, 28, 0, 0],
          },
        ],
      },
      { text: text.itemsHeading, style: "sectionTitle", margin: [0, 30, 0, 10] },
      {
        table: {
          headerRows: 1,
          widths: ["*", 56, 92, 92],
          body: [
            [
              { text: text.item, style: "tableHeader" },
              { text: text.qty, style: "tableHeader", alignment: "center" },
              { text: text.unit, style: "tableHeader", alignment: "right" },
              { text: text.total, style: "tableHeader", alignment: "right" },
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
              { text: text.companyDetails, style: "sectionEyebrow" },
              { text: config.company_address, style: "addressLine" },
              { text: config.company_phone, style: "addressLine" },
              ...(config.notes ? [{ text: config.notes, style: "notes", margin: [0, 18, 20, 0] }] : []),
            ],
            margin: [0, 28, 20, 0],
          },
          {
            width: 220,
            table: {
              widths: ["*", "auto"],
              body: [
                [{ text: text.subtotal, style: "totalLabel" }, { text: amount(order.item_subtotal), style: "totalValue" }],
                [{ text: text.shipping, style: "totalLabel" }, { text: amount(order.shipping_subtotal), style: "totalValue" }],
                ...discountRows,
                [{ text: text.tax, style: "totalLabel" }, { text: amount(order.tax_total), style: "totalValue" }],
                ...creditRows,
                [{ text: text.total, style: "grandTotalLabel" }, { text: amount(order.total), style: "grandTotalValue" }],
              ],
            },
            layout: "totalsLayout",
            margin: [0, 28, 0, 0],
          },
        ],
      },
      { text: text.footer, style: "footer" },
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
  };
}
