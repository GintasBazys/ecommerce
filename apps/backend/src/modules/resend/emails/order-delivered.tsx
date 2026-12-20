import { Link } from "react-email"
import { getEmailLinks, orderNumber } from "../../../lib/email"
import type { FulfillmentEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { RETURN_WINDOW_DAYS } from "../../../lib/return-policy"
import { EmailLayout, ItemList, OrderProgress, Panel, Paragraph, PrimaryButton } from "../email-layout"
import { previewFulfillment } from "../preview-data"

// Sent on delivery.created when staff mark a fulfillment as delivered with "Send notification" on
// (src/subscribers/delivery-created.ts).
export const subject = ({ order, locale }: FulfillmentEmailProps) => emailText(locale).orderDelivered.subject(String(orderNumber(order)))

export default function OrderDeliveredEmail({ order, customer_name, items, date, locale }: FulfillmentEmailProps) {
  const links = getEmailLinks(locale)
  const t = emailText(locale).orderDelivered
  const firstReviewable = items.find((item) => item.product_handle)?.product_handle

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
      <OrderProgress current="delivered" />
      {firstReviewable ? <PrimaryButton href={links.productReviews(firstReviewable)}>{t.writeReview}</PrimaryButton> : null}
      <ItemList
        title={t.items}
        items={items.map((item) => ({
          ...item,
          action: item.product_handle ? { label: t.review, href: links.productReviews(item.product_handle) } : null,
        }))}
      />
      <Panel title={t.notQuiteRight}>
        <Paragraph>
          {t.returnsBefore(RETURN_WINDOW_DAYS)}
          <Link href={links.accountOrder(order.id)} className="text-accent underline">
            {t.yourOrder}
          </Link>
          {t.returnsBetween}
          <Link href={links.returns} className="text-accent underline">
            {t.howReturnsWork}
          </Link>
          {t.returnsAfter}
        </Paragraph>
      </Panel>
    </EmailLayout>
  )
}

OrderDeliveredEmail.PreviewProps = previewFulfillment
