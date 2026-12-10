import { formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { OrderCanceledEmailProps } from "../../../lib/order-email"
import { EmailLayout, ItemList, orderTotalRows, Panel, Paragraph, PrimaryButton, Totals } from "../email-layout"
import { previewOrderCanceled } from "../preview-data"

// Sent on order.canceled (src/subscribers/order-canceled.ts). Medusa's cancel refunds captured
// payments and releases uncaptured ones; a refund also sends its own email (order-refunded).
export const subject = ({ order }: OrderCanceledEmailProps) => `Your order #${orderNumber(order)} has been cancelled`

export default function OrderCanceledEmail({ order, customer_name, items, totals, date }: OrderCanceledEmailProps) {
  const price = (amount: number) => formatPrice(amount, order.currency_code)

  return (
    <EmailLayout
      preview={`Order #${orderNumber(order)} has been cancelled. Nothing from it will be shipped.`}
      label="Order cancelled"
      heading={`Your order has been cancelled, ${customer_name}`}
      intro="Nothing from this order will be shipped."
      order={order}
      date={{ label: "Cancelled", iso: date }}
    >
      <Panel title="Your payment" tinted>
        <Paragraph>
          Any payment taken for this order goes back to your original payment method. If we refund you, we'll email you
          the amount.
        </Paragraph>
      </Panel>
      <ItemList title="Cancelled items" items={items.map((item) => ({ ...item, price: price(item.total) }))} />
      <Totals rows={orderTotalRows(totals, order.currency_code)} />
      <PrimaryButton href={getEmailLinks().shop}>Continue shopping</PrimaryButton>
    </EmailLayout>
  )
}

OrderCanceledEmail.PreviewProps = previewOrderCanceled
