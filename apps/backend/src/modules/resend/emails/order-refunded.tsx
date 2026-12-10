import { formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { RefundEmailProps } from "../../../lib/refund-email"
import { EmailLayout, PrimaryButton, Totals } from "../email-layout"
import { previewRefund } from "../preview-data"

// Sent on payment.refunded, whenever staff refund an order in the admin: after a return, a
// cancellation, or as an adjustment.
export const subject = ({ order }: RefundEmailProps) => `Your refund for order #${orderNumber(order)} is on its way`

export default function OrderRefundedEmail(props: RefundEmailProps) {
  const price = (amount: number) => formatPrice(amount, props.order.currency_code)
  const rows = [
    ...(props.refund.reason ? [{ label: "Reason", value: props.refund.reason }] : []),
    { label: "Order total", value: price(props.order.total) },
    ...(props.refunded_total > props.refund.amount ? [{ label: "Refunded on this order", value: price(props.refunded_total) }] : []),
    { label: "This refund", value: price(props.refund.amount), strong: true },
  ]

  return (
    <EmailLayout
      preview={`${price(props.refund.amount)} is on its way back to you for order #${orderNumber(props.order)}.`}
      label="Refund issued"
      heading={`We've refunded ${price(props.refund.amount)}, ${props.customer_name}`}
      intro="It goes back to the card or account you paid with. Your bank usually shows it within a few business days."
      order={props.order}
      date={{ label: "Refunded", iso: props.refund.created_at }}
    >
      <Totals title="Refund details" rows={rows} />
      <PrimaryButton href={getEmailLinks().orderStatus(props.order.id)}>View your order</PrimaryButton>
    </EmailLayout>
  )
}

OrderRefundedEmail.PreviewProps = previewRefund
