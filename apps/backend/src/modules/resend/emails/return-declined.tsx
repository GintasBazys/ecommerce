import { Heading, Section, Text } from "@react-email/components"
import { type ReturnEmailProps } from "../../../lib/return-email"
import { mockReturnEmail, ReturnEmailLayout, ReturnItems, supportEmail } from "../return-email-layout"

// Sent when staff decline a return request in the admin, with their reason.
function ReturnDeclinedEmailComponent(props: ReturnEmailProps) {
  return (
    <ReturnEmailLayout
      order={props.order}
      preview="We couldn't accept your return request"
      label="Return declined"
      heading={`Sorry, ${props.customer_name}.`}
      intro="We couldn't accept your return request. Please don't send these items back."
      dateLabel="Requested on"
      date={props.return.requested_at}
    >
      <ReturnItems
        title="Items in the request"
        items={props.return.items}
        describe={(item) => [`Qty ${item.quantity}`, item.reason].filter(Boolean).join(" • ")}
      />

      <Section className="mt-8 rounded-[22px] border border-[#ece7de] px-6 py-6">
        <Heading className="m-0 text-[22px] font-semibold text-[#171717]">Why</Heading>
        <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#52525b]">
          {props.return.decline_reason || "The items don't meet our return policy."}
        </Text>
        <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#52525b]">
          If you think this is a mistake, reply to this email or write to {supportEmail}.
        </Text>
      </Section>
    </ReturnEmailLayout>
  )
}

export const returnDeclinedEmail = (props: ReturnEmailProps) => <ReturnDeclinedEmailComponent {...props} />

export default () => <ReturnDeclinedEmailComponent {...mockReturnEmail} />
