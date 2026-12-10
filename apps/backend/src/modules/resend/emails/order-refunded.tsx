import { formatDate, formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { RefundEmailProps } from "../../../lib/refund-email"
import { EmailLayout, PrimaryButton, Totals } from "../email-layout"
import { previewRefund } from "../preview-data"

// Sent on payment.refunded, whenever staff refund an order in the admin: after a return, a
// cancellation, or as an adjustment.
function OrderRefundedEmailComponent(props: RefundEmailProps) {
  const links = getEmailLinks()
  const price = (amount: number) => formatPrice(amount, props.order.currency_code)
  const refundedOn = formatDate(props.refund.created_at)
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
      facts={[{ label: "Order", value: `#${orderNumber(props.order)}` }, ...(refundedOn ? [{ label: "Refunded", value: refundedOn }] : [])]}
      links={links}
    >
      <Totals title="Refund details" rows={rows} />
      <PrimaryButton href={links.orderStatus(props.order.id)}>View your order</PrimaryButton>
    </EmailLayout>
  )
}

export const orderRefundedEmail = (props: RefundEmailProps) => <OrderRefundedEmailComponent {...props} />

export default () => <OrderRefundedEmailComponent {...previewRefund} />
