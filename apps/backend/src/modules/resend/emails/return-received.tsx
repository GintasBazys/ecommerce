import { Heading, Section, Text } from "@react-email/components"
import { describeReceivedItem, type ReturnEmailProps } from "../../../lib/return-email"
import { formatPrice, mockReturnEmail, ReturnEmailLayout, ReturnItems } from "../return-email-layout"

// Sent on order.return_received, once staff have marked the items as received in the admin. Staff
// refund afterwards (or sometimes before the parcel arrives), so it covers both.
function ReturnReceivedEmailComponent(props: ReturnEmailProps) {
  const refunded = props.refunded_total

  return (
    <ReturnEmailLayout
      order={props.order}
      preview="Your return has arrived"
      label="Return received"
      heading={`Good news, ${props.customer_name}.`}
      intro="Your return has arrived at our warehouse and has been checked in."
      dateLabel="Received on"
      date={props.return.received_at}
    >
      <ReturnItems title="Items received" items={props.return.items} describe={describeReceivedItem} />

      <Section className="mt-8 rounded-[22px] border border-[#ece7de] px-6 py-6">
        <Heading className="m-0 text-[24px] font-semibold text-[#171717]">Your refund</Heading>
        <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#52525b]">
          {refunded > 0
            ? `We've already refunded ${formatPrice(refunded, props.order.currency_code)} to your original payment method. Your bank or payment provider may need a few business days to show it.`
            : "We'll refund the items to your original payment method within a few business days and email you as soon as the refund is on its way."}
        </Text>
      </Section>
    </ReturnEmailLayout>
  )
}

export const returnReceivedEmail = (props: ReturnEmailProps) => <ReturnReceivedEmailComponent {...props} />

export default () => <ReturnReceivedEmailComponent {...mockReturnEmail} />
