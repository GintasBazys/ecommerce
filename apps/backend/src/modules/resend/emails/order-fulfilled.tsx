import { getEmailLinks, orderNumber } from "../../../lib/email"
import type { FulfillmentEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, ItemList, OrderProgress, Paragraph, PrimaryButton, ServiceNotes, ShippingDetails } from "../email-layout"
import { previewFulfillment } from "../preview-data"

// Sent on order.fulfillment_created when staff create a fulfillment with "Send notification" on
// (src/subscribers/order-fulfillment-created.ts): these items are packed and wait for the carrier.
export const subject = ({ order, locale }: FulfillmentEmailProps) => emailText(locale).orderFulfilled.subject(String(orderNumber(order)))

export default function OrderFulfilledEmail({ order, customer_name, items, remaining_quantity, shipping_address, shipping_method, date, locale }: FulfillmentEmailProps) {
  const links = getEmailLinks(locale)
  const { orderFulfilled: t, layout } = emailText(locale)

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
      <OrderProgress current="packed" />
      <PrimaryButton href={links.orderStatus(order.id)}>{layout.trackOrder}</PrimaryButton>
      <ItemList title={t.items} items={items} />
      {remaining_quantity > 0 ? <Paragraph>{t.remaining(remaining_quantity)}</Paragraph> : null}
      <ShippingDetails address={shipping_address} method={shipping_method} />
      <ServiceNotes />
    </EmailLayout>
  )
}

OrderFulfilledEmail.PreviewProps = previewFulfillment
