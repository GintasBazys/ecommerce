import { formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { OrderCanceledEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, Panel, Paragraph, PricedItems, PrimaryButton } from "../email-layout"
import { previewOrderCanceled } from "../preview-data"

// Sent on order.canceled (src/subscribers/order-canceled.ts). Medusa's cancel refunds captured payments and releases
// uncaptured ones. It sends no refund event, so this is also the customer's refund email.
export const subject = ({ order, locale }: OrderCanceledEmailProps) => emailText(locale).orderCanceled.subject(String(orderNumber(order)))

export default function OrderCanceledEmail({ order, customer_name, items, totals, refunded_total, returned_credit, date, locale }: OrderCanceledEmailProps) {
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
        <Paragraph>{refunded_total > 0 ? t.refunded(formatPrice(refunded_total, order.currency_code, locale)) : t.payment}</Paragraph>
        {returned_credit > 0 && <Paragraph>{t.returnedCredit(formatPrice(returned_credit, order.currency_code, locale))}</Paragraph>}
      </Panel>
      <PricedItems title={t.items} items={items} totals={totals} currencyCode={order.currency_code} refunded={refunded_total} />
      <PrimaryButton href={getEmailLinks(locale).shop}>{t.continueShopping}</PrimaryButton>
    </EmailLayout>
  )
}

OrderCanceledEmail.PreviewProps = previewOrderCanceled
