import { formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { OrderPlacedEmailProps } from "../../../lib/email-props"
import { EmailLayout, OrderProgress, Paragraph, PricedItems, PrimaryButton, ServiceNotes, ShippingDetails } from "../email-layout"
import { previewOrderPlaced } from "../preview-data"

// Sent on order.placed (src/workflows/send-order-confirmation.ts), with the invoice attached.
export const subject = ({ order }: OrderPlacedEmailProps) => `Order #${orderNumber(order)} confirmed`

export default function OrderPlacedEmail({ order, customer_name, items, totals, shipping_address, shipping_method }: OrderPlacedEmailProps) {
  const links = getEmailLinks()

  return (
    <EmailLayout
      preview={`Order #${orderNumber(order)} confirmed: ${formatPrice(totals.total, order.currency_code)}. We'll email you when it ships.`}
      label="Order confirmed"
      heading={`Thanks for your order, ${customer_name}`}
      intro="We're getting it ready and will email you when it ships."
      order={order}
      date={{ label: "Placed", iso: order.created_at }}
    >
      <OrderProgress current="placed" />
      <PrimaryButton href={links.orderStatus(order.id)}>View order status</PrimaryButton>
      <PricedItems title="Order summary" items={items} totals={totals} currencyCode={order.currency_code} />
      <ShippingDetails address={shipping_address} method={shipping_method} />
      <Paragraph>Your invoice is attached as a PDF.</Paragraph>
      <ServiceNotes />
    </EmailLayout>
  )
}

OrderPlacedEmail.PreviewProps = previewOrderPlaced
