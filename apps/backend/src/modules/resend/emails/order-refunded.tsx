import { Column, Heading, Row, Section, Text } from "@react-email/components"
import type { RefundEmailProps } from "../../../lib/refund-email"
import { formatPrice, ReturnEmailLayout } from "../return-email-layout"

// Sent on payment.refunded, whenever staff refund an order in the admin: after a return, or as an
// adjustment without one.
function OrderRefundedEmailComponent(props: RefundEmailProps) {
  const price = (amount: number) => formatPrice(amount, props.order.currency_code)
  const rows = [
    { label: "This refund", value: price(props.refund.amount), strong: true },
    ...(props.refund.reason ? [{ label: "Reason", value: props.refund.reason, strong: false }] : []),
    ...(props.refunded_total > props.refund.amount
      ? [{ label: "Refunded on this order", value: price(props.refunded_total), strong: false }]
      : []),
    { label: "Order total", value: price(props.order.total), strong: false },
  ]

  return (
    <ReturnEmailLayout
      order={props.order}
      preview={`Your refund of ${price(props.refund.amount)} is on its way`}
      label="Refund issued"
      heading={`Your refund is on its way, ${props.customer_name}.`}
      intro={`We've refunded ${price(props.refund.amount)} to your original payment method.`}
      dateLabel="Refunded on"
      date={props.refund.created_at}
    >
      <Section className="rounded-[22px] border border-[#ece7de] bg-[#faf8f4] px-6 py-6">
        <Heading className="m-0 text-[24px] font-semibold text-[#171717]">Refund details</Heading>
        {rows.map((row) => (
          <Row key={row.label} className="mt-4">
            <Column className="w-1/2">
              <Text className="m-0 text-[15px] text-[#52525b]">{row.label}</Text>
            </Column>
            <Column className="w-1/2 text-right">
              <Text className={`m-0 text-[15px] text-[#171717] ${row.strong ? "font-semibold" : ""}`}>{row.value}</Text>
            </Column>
          </Row>
        ))}
      </Section>

      <Section className="mt-8 rounded-[22px] border border-[#ece7de] px-6 py-6">
        <Heading className="m-0 text-[22px] font-semibold text-[#171717]">When will I see it?</Heading>
        <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#52525b]">
          Refunds go back to the card or account you paid with. Your bank or payment provider usually shows them
          within a few business days.
        </Text>
      </Section>
    </ReturnEmailLayout>
  )
}

export const orderRefundedEmail = (props: RefundEmailProps) => <OrderRefundedEmailComponent {...props} />

const mockRefund: RefundEmailProps = {
  order: { id: "order_01JTEST", display_id: 70, currency_code: "eur", total: 2.42 },
  customer_name: "Ada",
  refund: { amount: 1.21, created_at: "2026-12-09T17:35:27.000Z", reason: "Customer Care Adjustment" },
  refunded_total: 1.21,
}

export default () => <OrderRefundedEmailComponent {...mockRefund} />
