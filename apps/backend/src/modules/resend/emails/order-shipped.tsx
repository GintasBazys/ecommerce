import { Link, Text } from "@react-email/components"
import { formatDate, getEmailLinks, orderNumber } from "../../../lib/email"
import type { FulfillmentEmailProps } from "../../../lib/order-email"
import { Details, EmailLayout, ItemList, OrderProgress, Panel, Paragraph, PrimaryButton, ServiceNotes } from "../email-layout"
import { previewFulfillment } from "../preview-data"

// Sent on shipment.created when staff mark a fulfillment as shipped with "Send notification" on
// (src/subscribers/shipment-created.ts). Tracking comes from the fulfillment's labels.
function OrderShippedEmailComponent({ order, customer_name, items, remaining_quantity, shipping_address, shipping_method, tracking, date }: FulfillmentEmailProps) {
  const links = getEmailLinks()
  const shippedOn = formatDate(date)
  const carrierUrl = tracking.find((entry) => entry.url)?.url

  return (
    <EmailLayout
      preview={`Order #${orderNumber(order)} has shipped${tracking[0] ? `. Tracking number ${tracking[0].number}` : ""}.`}
      label="Shipped"
      heading={`Your order is on its way, ${customer_name}`}
      facts={[{ label: "Order", value: `#${orderNumber(order)}` }, ...(shippedOn ? [{ label: "Shipped", value: shippedOn }] : [])]}
      links={links}
    >
      <OrderProgress current="shipped" />
      <Panel tinted>
        {shipping_method ? <Text className="m-0 text-[14px] leading-[22px] text-muted">{shipping_method}</Text> : null}
        {tracking.length ? (
          tracking.map((entry) => (
            <Text key={entry.number} className="m-0 text-[14px] leading-[22px] text-ink">
              Tracking number <strong>{entry.number}</strong>
              {entry.url ? (
                <>
                  {" · "}
                  <Link href={entry.url} className="font-bold text-brand underline">
                    Track parcel
                  </Link>
                </>
              ) : null}
            </Text>
          ))
        ) : (
          <Text className="m-0 text-[14px] leading-[22px] text-ink">No tracking number for this shipment. Follow it on your order status page.</Text>
        )}
      </Panel>
      <PrimaryButton href={carrierUrl ?? links.orderStatus(order.id)}>Track order</PrimaryButton>
      <ItemList title="In this shipment" items={items.map((item) => ({ ...item, detail: `Qty ${item.quantity}` }))} />
      {remaining_quantity > 0 ? (
        <Paragraph>
          {remaining_quantity === 1 ? "1 more item ships" : `${remaining_quantity} more items ship`} separately.
        </Paragraph>
      ) : null}
      <Details columns={[{ title: "Shipping to", lines: shipping_address }]} />
      <Paragraph>
        <Link href={links.orderStatus(order.id)} className="text-brand underline">
          View your order status
        </Link>
      </Paragraph>
      <ServiceNotes links={links} />
    </EmailLayout>
  )
}

export const orderShippedEmail = (props: FulfillmentEmailProps) => <OrderShippedEmailComponent {...props} />

export default () => <OrderShippedEmailComponent {...previewFulfillment} />
