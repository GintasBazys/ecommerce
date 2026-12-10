import { Link } from "@react-email/components"
import { getEmailLinks, orderNumber } from "../../../lib/email"
import type { FulfillmentEmailProps } from "../../../lib/order-email"
import { RETURN_WINDOW_DAYS } from "../../../lib/return-policy"
import { EmailLayout, ItemList, OrderProgress, Panel, Paragraph, PrimaryButton } from "../email-layout"
import { previewFulfillment } from "../preview-data"

// Sent on delivery.created when staff mark a fulfillment as delivered with "Send notification" on
// (src/subscribers/delivery-created.ts).
export const subject = ({ order }: FulfillmentEmailProps) => `Your order #${orderNumber(order)} has been delivered`

export default function OrderDeliveredEmail({ order, customer_name, items, date }: FulfillmentEmailProps) {
  const links = getEmailLinks()
  const firstReviewable = items.find((item) => item.product_handle)?.product_handle

  return (
    <EmailLayout
      preview={`Order #${orderNumber(order)} has been delivered. Tell us what you think.`}
      label="Delivered"
      heading={`Your order has arrived, ${customer_name}`}
      intro="We hope you like it. A quick review helps other shoppers."
      order={order}
      date={{ label: "Delivered", iso: date }}
    >
      <OrderProgress current="delivered" />
      {firstReviewable ? <PrimaryButton href={links.productReviews(firstReviewable)}>Write a review</PrimaryButton> : null}
      <ItemList
        title="Delivered"
        items={items.map((item) => ({
          ...item,
          action: item.product_handle ? { label: "Review", href: links.productReviews(item.product_handle) } : null,
        }))}
      />
      <Panel title="Not quite right?">
        <Paragraph>
          Return unused items in their original condition within {RETURN_WINDOW_DAYS} days of delivery. Start a return from{" "}
          <Link href={links.accountOrder(order.id)} className="text-brand underline">
            your order
          </Link>
          , or read{" "}
          <Link href={links.returns} className="text-brand underline">
            how returns work
          </Link>
          .
        </Paragraph>
      </Panel>
    </EmailLayout>
  )
}

OrderDeliveredEmail.PreviewProps = previewFulfillment
