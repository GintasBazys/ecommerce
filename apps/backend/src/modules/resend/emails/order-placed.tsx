import { formatDate, formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { OrderPlacedEmailProps } from "../../../lib/order-email"
import { Details, EmailLayout, ItemList, OrderProgress, orderTotalRows, Paragraph, PrimaryButton, ServiceNotes, Totals } from "../email-layout"
import { previewOrderPlaced } from "../preview-data"

// Sent on order.placed (src/workflows/send-order-confirmation.ts), with the invoice attached.
function OrderPlacedEmailComponent({ order, customer_name, items, totals, shipping_address, shipping_method }: OrderPlacedEmailProps) {
  const links = getEmailLinks()
  const price = (amount: number) => formatPrice(amount, order.currency_code)
  const placedOn = formatDate(order.created_at)

  return (
    <EmailLayout
      preview={`Order #${orderNumber(order)} confirmed: ${price(totals.total)}. We'll email you when it ships.`}
      label="Order confirmed"
      heading={`Thanks for your order, ${customer_name}`}
      intro="We're getting it ready and will email you when it ships."
      facts={[{ label: "Order", value: `#${orderNumber(order)}` }, ...(placedOn ? [{ label: "Placed", value: placedOn }] : [])]}
      links={links}
    >
      <OrderProgress current="placed" />
      <PrimaryButton href={links.orderStatus(order.id)}>View order status</PrimaryButton>
      <ItemList
        title="Order summary"
        items={items.map((item) => ({ ...item, detail: `Qty ${item.quantity}`, price: item.total === null ? null : price(item.total) }))}
      />
      <Totals rows={orderTotalRows(totals, order.currency_code)} />
      <Details
        columns={[
          { title: "Shipping to", lines: shipping_address },
          { title: "Delivery", lines: shipping_method ? [shipping_method] : [] },
        ]}
      />
      <Paragraph>Your invoice is attached as a PDF.</Paragraph>
      <ServiceNotes links={links} />
    </EmailLayout>
  )
}

export const orderPlacedEmail = (props: OrderPlacedEmailProps) => <OrderPlacedEmailComponent {...props} />

export default () => <OrderPlacedEmailComponent {...previewOrderPlaced} />
