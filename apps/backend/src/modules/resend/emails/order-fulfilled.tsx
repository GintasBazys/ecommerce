import { formatDate, getEmailLinks, orderNumber } from "../../../lib/email"
import type { FulfillmentEmailProps } from "../../../lib/order-email"
import { Details, EmailLayout, ItemList, OrderProgress, Paragraph, PrimaryButton, ServiceNotes } from "../email-layout"
import { previewFulfillment } from "../preview-data"

// Sent on order.fulfillment_created when staff create a fulfillment with "Send notification" on
// (src/subscribers/order-fulfillment-created.ts): these items are packed and wait for the carrier.
function OrderFulfilledEmailComponent({ order, customer_name, items, remaining_quantity, shipping_address, shipping_method, date }: FulfillmentEmailProps) {
  const links = getEmailLinks()
  const packedOn = formatDate(date)

  return (
    <EmailLayout
      preview={`Order #${orderNumber(order)} is packed. We'll send tracking details when it ships.`}
      label="Being prepared"
      heading={`Your order is packed, ${customer_name}`}
      intro="It's waiting for the carrier. We'll send tracking details when it ships."
      facts={[{ label: "Order", value: `#${orderNumber(order)}` }, ...(packedOn ? [{ label: "Packed", value: packedOn }] : [])]}
      links={links}
    >
      <OrderProgress current="packed" />
      <PrimaryButton href={links.orderStatus(order.id)}>Track order</PrimaryButton>
      <ItemList title="In this parcel" items={items.map((item) => ({ ...item, detail: `Qty ${item.quantity}` }))} />
      {remaining_quantity > 0 ? (
        <Paragraph>
          {remaining_quantity === 1 ? "1 more item follows" : `${remaining_quantity} more items follow`} in a separate parcel.
        </Paragraph>
      ) : null}
      <Details
        columns={[
          { title: "Shipping to", lines: shipping_address },
          { title: "Delivery", lines: shipping_method ? [shipping_method] : [] },
        ]}
      />
      <ServiceNotes links={links} />
    </EmailLayout>
  )
}

export const orderFulfilledEmail = (props: FulfillmentEmailProps) => <OrderFulfilledEmailComponent {...props} />

export default () => <OrderFulfilledEmailComponent {...previewFulfillment} />
