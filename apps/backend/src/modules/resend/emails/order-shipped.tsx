import { Link, Text } from "react-email"
import { getEmailLinks, orderNumber } from "../../../lib/email"
import type { FulfillmentEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { Details, EmailLayout, ItemList, OrderProgress, Panel, Paragraph, PrimaryButton, ServiceNotes } from "../email-layout"
import { previewFulfillment } from "../preview-data"

// Sent on shipment.created when staff mark a fulfillment as shipped with "Send notification" on
// (src/subscribers/shipment-created.ts). Tracking comes from the fulfillment's labels.
export const subject = ({ order, locale }: FulfillmentEmailProps) => emailText(locale).orderShipped.subject(String(orderNumber(order)))

export default function OrderShippedEmail({ order, customer_name, items, remaining_quantity, shipping_address, shipping_method, tracking, date, locale }: FulfillmentEmailProps) {
  const links = getEmailLinks(locale)
  const { orderShipped: t, layout } = emailText(locale)
  const carrierUrl = tracking.find((entry) => entry.url)?.url

  return (
    <EmailLayout
      locale={locale}
      preview={t.preview(String(orderNumber(order)), tracking[0]?.number ?? null)}
      label={t.label}
      heading={t.heading(customer_name)}
      order={order}
      date={{ label: t.date, iso: date }}
    >
      <OrderProgress current="shipped" />
      <Panel tinted>
        {shipping_method ? <Text className="m-0 text-[14px] leading-[22px] text-muted">{shipping_method}</Text> : null}
        {tracking.length ? (
          tracking.map((entry) => (
            <Text key={entry.number} className="m-0 text-[14px] leading-[22px] text-ink">
              {t.trackingNumber} <strong>{entry.number}</strong>
              {entry.url ? (
                <>
                  {" · "}
                  <Link href={entry.url} className="font-bold text-accent underline">
                    {t.trackParcel}
                  </Link>
                </>
              ) : null}
            </Text>
          ))
        ) : (
          <Text className="m-0 text-[14px] leading-[22px] text-ink">{t.noTracking}</Text>
        )}
      </Panel>
      <PrimaryButton href={carrierUrl ?? links.orderStatus(order.id)}>{layout.trackOrder}</PrimaryButton>
      <ItemList title={t.items} items={items} />
      {remaining_quantity > 0 ? <Paragraph>{t.remaining(remaining_quantity)}</Paragraph> : null}
      <Details columns={[{ title: layout.shippingTo, lines: shipping_address }]} />
      <Paragraph>
        <Link href={links.orderStatus(order.id)} className="text-accent underline">
          {t.viewStatus}
        </Link>
      </Paragraph>
      <ServiceNotes />
    </EmailLayout>
  )
}

OrderShippedEmail.PreviewProps = previewFulfillment
