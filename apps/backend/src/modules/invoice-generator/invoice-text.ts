import type { EmailLocale } from "../../lib/email-text"

// The invoice PDF's own words, in each language the shop emails in. The invoice is written in the language
// the order was placed in (order.locale), like the order confirmation it is attached to. Staff-entered
// company details and notes (invoice config) are printed as entered.
const en = {
  documentSubject: "Order invoice",
  title: "INVOICE",
  subtitle: "Order invoice",
  invoice: "Invoice",
  order: "Order",
  issued: "Issued",
  payment: "Payment",
  shipping: "Shipping",
  orderDate: "Order date",
  billTo: "BILL TO",
  shipTo: "SHIP TO",
  notProvided: "Not provided",
  itemsHeading: "Items in this order",
  item: "Item",
  qty: "Qty",
  unit: "Unit",
  total: "Total",
  itemFallback: "Order item",
  variantFallback: "Standard option",
  companyDetails: "Company details",
  subtotal: "Subtotal",
  tax: "Tax",
  discount: "Discount",
  giftCards: "Gift cards",
  storeCredit: "Store credit",
  footer: "This document serves as a payment receipt and invoice for the completed order above.",
}

export type InvoiceText = typeof en

const lt: InvoiceText = {
  documentSubject: "Užsakymo sąskaita faktūra",
  title: "SĄSKAITA FAKTŪRA",
  subtitle: "Užsakymo sąskaita",
  invoice: "Sąskaita",
  order: "Užsakymas",
  issued: "Išrašyta",
  payment: "Mokėjimas",
  shipping: "Pristatymas",
  orderDate: "Užsakymo data",
  billTo: "MOKĖTOJAS",
  shipTo: "PRISTATYMO ADRESAS",
  notProvided: "Nenurodyta",
  itemsHeading: "Užsakytos prekės",
  item: "Prekė",
  qty: "Kiekis",
  unit: "Kaina",
  total: "Iš viso",
  itemFallback: "Užsakyta prekė",
  variantFallback: "Standartinis variantas",
  companyDetails: "Įmonės rekvizitai",
  subtotal: "Tarpinė suma",
  tax: "PVM",
  discount: "Nuolaida",
  giftCards: "Dovanų kortelės",
  storeCredit: "Parduotuvės kreditas",
  footer: "Šis dokumentas yra mokėjimo kvitas ir sąskaita faktūra už aukščiau nurodytą užsakymą.",
}

export function invoiceText(locale: EmailLocale = "en"): InvoiceText {
  return locale === "lt" ? lt : en
}
