import { Heading, Section, Text } from "@react-email/components"
import { RETURN_WINDOW_DAYS, type ReturnEmailProps } from "../../../lib/return-email"
import { RETURN_SHIP_BY_DAYS } from "../../../lib/return-status"
import { mockReturnEmail, ReturnEmailLayout, ReturnItems } from "../return-email-layout"

// Sent on order.return_requested. Return labels are emailed by staff after review, so this one only
// explains the next steps (they match the storefront's /returns page).
const nextSteps = [
  { title: "We review your request", body: "We check your request and email you a return label, or explain why we can't accept it." },
  { title: "Pack the item", body: "Use the original packaging where possible and include all tags, accessories and inserts." },
  { title: "Ship it back", body: `Attach the label and drop the parcel off with the carrier within ${RETURN_SHIP_BY_DAYS} days. We confirm by email when it arrives.` },
  { title: "Get your refund", body: "Once we've checked the items, we refund your original payment method and email you." },
]

function ReturnRequestedEmailComponent(props: ReturnEmailProps) {
  return (
    <ReturnEmailLayout
      order={props.order}
      preview="We've received your return request"
      label="Return requested"
      heading={`Thanks, ${props.customer_name}.`}
      intro="We've received your return request. Here is what happens next."
      dateLabel="Requested on"
      date={props.return.requested_at}
    >
      <ReturnItems
        title="Items to return"
        items={props.return.items}
        describe={(item) => [`Qty ${item.quantity}`, item.reason].filter(Boolean).join(" • ")}
      />

      <Section className="mt-8 rounded-[22px] border border-[#ece7de] px-6 py-6">
        <Heading className="m-0 text-[24px] font-semibold text-[#171717]">What happens next</Heading>
        {nextSteps.map((step, index) => (
          <Section key={step.title} className="mt-5">
            <Text className="m-0 text-[16px] font-semibold leading-[24px] text-[#171717]">
              {index + 1}. {step.title}
            </Text>
            <Text className="m-0 mt-1 text-[15px] leading-[26px] text-[#52525b]">{step.body}</Text>
          </Section>
        ))}
        <Text className="m-0 mt-6 text-[14px] leading-[24px] text-[#71717a]">
          Items can be returned within {RETURN_WINDOW_DAYS} days of delivery, unused and in their original condition. You can
          cancel this request from your order page until we receive the parcel.
        </Text>
      </Section>
    </ReturnEmailLayout>
  )
}

export const returnRequestedEmail = (props: ReturnEmailProps) => <ReturnRequestedEmailComponent {...props} />

export default () => <ReturnRequestedEmailComponent {...mockReturnEmail} />
