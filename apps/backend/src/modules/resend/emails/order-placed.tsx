import { formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { OrderPlacedEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, OrderProgress, Paragraph, PricedItems, PrimaryButton, ServiceNotes, ShippingDetails } from "../email-layout"
import { previewOrderPlaced } from "../preview-data"

// Sent on order.placed (src/workflows/send-order-confirmation.ts), with the invoice attached.
export const subject = ({ order, locale }: OrderPlacedEmailProps) => emailText(locale).orderPlaced.subject(String(orderNumber(order)))

export default function OrderPlacedEmail({ order, customer_name, items, totals, shipping_address, shipping_method, invoice_attached, locale }: OrderPlacedEmailProps) {
  const links = getEmailLinks(locale)
  const t = emailText(locale).orderPlaced
  const number = String(orderNumber(order))

  return (
    <EmailLayout
      locale={locale}
      preview={t.preview(number, formatPrice(totals.total, order.currency_code, locale))}
      label={t.label}
      heading={t.heading(customer_name)}
      intro={t.intro}
      order={order}
      date={{ label: t.date, iso: order.created_at }}
    >
      <OrderProgress current="placed" />
      <PrimaryButton href={links.orderStatus(order.id)}>{t.button}</PrimaryButton>
      <PricedItems title={t.summary} items={items} totals={totals} currencyCode={order.currency_code} />
      <ShippingDetails address={shipping_address} method={shipping_method} />
      <Paragraph>{invoice_attached ? t.invoice : t.invoiceMissing}</Paragraph>
      <ServiceNotes />
    </EmailLayout>
  )
}

OrderPlacedEmail.PreviewProps = previewOrderPlaced
