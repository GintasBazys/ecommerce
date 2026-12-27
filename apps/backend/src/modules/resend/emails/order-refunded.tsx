import { formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { RefundEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, PrimaryButton, Totals } from "../email-layout"
import { previewRefund } from "../preview-data"

// Sent on payment.refunded, whenever staff refund an order in the admin: after a return or as an adjustment. A
// cancelled order's refund is in its own email (order-canceled).
export const subject = ({ order, locale }: RefundEmailProps) => emailText(locale).orderRefunded.subject(String(orderNumber(order)))

export default function OrderRefundedEmail(props: RefundEmailProps) {
  const { locale } = props
  const { orderRefunded: t, layout } = emailText(locale)
  const price = (amount: number) => formatPrice(amount, props.order.currency_code, locale)
  const rows = [
    ...(props.refund.reason ? [{ label: t.reason, value: props.refund.reason }] : []),
    { label: t.paid, value: price(props.paid_total) },
    ...(props.refunded_total > props.refund.amount ? [{ label: t.refundedOnOrder, value: price(props.refunded_total) }] : []),
    { label: t.thisRefund, value: price(props.refund.amount), strong: true },
  ]

  return (
    <EmailLayout
      locale={locale}
      preview={t.preview(price(props.refund.amount), String(orderNumber(props.order)))}
      label={t.label}
      heading={t.heading(price(props.refund.amount), props.customer_name)}
      intro={t.intro}
      order={props.order}
      date={{ label: t.date, iso: props.refund.created_at }}
    >
      <Totals title={t.details} rows={rows} />
      <PrimaryButton href={getEmailLinks(locale).orderStatus(props.order.id)}>{layout.viewYourOrder}</PrimaryButton>
    </EmailLayout>
  )
}

OrderRefundedEmail.PreviewProps = previewRefund
