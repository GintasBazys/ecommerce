import { formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { OrderCanceledEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, Panel, Paragraph, PricedItems, PrimaryButton } from "../email-layout"
import { previewOrderCanceled } from "../preview-data"

// Sent on order.canceled (src/subscribers/order-canceled.ts). Medusa's cancel refunds captured payments and releases
// uncaptured ones. It sends no refund event, so this is also the customer's refund email.
export const subject = ({ order, locale }: OrderCanceledEmailProps) => emailText(locale).orderCanceled.subject(String(orderNumber(order)))

export default function OrderCanceledEmail({ order, customer_name, items, totals, date, locale }: OrderCanceledEmailProps) {
  const t = emailText(locale).orderCanceled

  return (
    <EmailLayout
      locale={locale}
      preview={t.preview(String(orderNumber(order)))}
      label={t.label}
      heading={t.heading(customer_name)}
      intro={t.intro}
      order={order}
      date={{ label: t.date, iso: date }}
    >
      <Panel title={t.paymentTitle} tinted>
        <Paragraph>{totals.refunded ? t.refunded(formatPrice(totals.refunded, order.currency_code, locale)) : t.payment}</Paragraph>
      </Panel>
      <PricedItems title={t.items} items={items} totals={totals} currencyCode={order.currency_code} />
      <PrimaryButton href={getEmailLinks(locale).shop}>{t.continueShopping}</PrimaryButton>
    </EmailLayout>
  )
}

OrderCanceledEmail.PreviewProps = previewOrderCanceled
