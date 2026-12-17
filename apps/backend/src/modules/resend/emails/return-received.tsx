import { formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { ReturnEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, Panel, Paragraph, PrimaryButton, ReturnItemList } from "../email-layout"
import { previewReturn } from "../preview-data"

// Sent on order.return_received, once staff have marked the items as received in the admin. Staff
// refund afterwards (or sometimes before the parcel arrives), so it covers both.
export const subject = ({ order, locale }: ReturnEmailProps) => emailText(locale).returnReceived.subject(String(orderNumber(order)))

export default function ReturnReceivedEmail(props: ReturnEmailProps) {
  const { locale } = props
  const { returnReceived: t, layout } = emailText(locale)
  const refunded = props.refunded_total

  return (
    <EmailLayout
      locale={locale}
      preview={t.preview(String(orderNumber(props.order)))}
      label={t.label}
      heading={t.heading(props.customer_name)}
      intro={t.intro}
      order={props.order}
      date={{ label: t.date, iso: props.return.received_at }}
    >
      <Panel title={t.refundTitle} tinted>
        <Paragraph>{refunded > 0 ? t.refunded(formatPrice(refunded, props.order.currency_code, locale)) : t.refundPending}</Paragraph>
      </Panel>
      <ReturnItemList title={t.items} items={props.return.items} received />
      <PrimaryButton href={getEmailLinks(locale).accountOrder(props.order.id)}>{layout.viewYourOrder}</PrimaryButton>
    </EmailLayout>
  )
}

ReturnReceivedEmail.PreviewProps = previewReturn
