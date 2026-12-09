import { Button, Heading, Link, Section, Text } from "@react-email/components"
import { type ReturnEmailProps } from "../../../lib/return-email"
import { RETURN_SHIP_BY_DAYS } from "../../../lib/return-status"
import { formatDate, mockReturnEmail, ReturnEmailLayout, ReturnItems } from "../return-email-layout"

// Sent when staff approve a return request by uploading its label in the admin.
function ReturnLabelEmailComponent(props: ReturnEmailProps) {
  const shipBy = formatDate(props.return.ship_by)

  return (
    <ReturnEmailLayout
      order={props.order}
      preview="Your return label is ready"
      label="Return approved"
      heading={`Your return is approved, ${props.customer_name}.`}
      intro="Print the label, attach it to the parcel and drop it off with the carrier."
      dateLabel="Send by"
      date={props.return.ship_by}
    >
      {props.return.label_url ? (
        <Section className="rounded-[22px] bg-[#faf8f4] px-6 py-6 text-center">
          <Button
            className="rounded-[999px] bg-[#171717] px-6 py-4 text-[14px] font-semibold text-white no-underline"
            href={props.return.label_url}
          >
            Download return label
          </Button>
          <Text className="m-0 mt-4 text-[13px] leading-[22px] text-[#71717a]">
            If the button doesn't work, open this link:{" "}
            <Link href={props.return.label_url} className="break-all text-[#171717] underline">
              {props.return.label_url}
            </Link>
          </Text>
        </Section>
      ) : null}

      <Section className="mt-8">
        <ReturnItems
          title="Items to send back"
          items={props.return.items}
          describe={(item) => [`Qty ${item.quantity}`, item.reason].filter(Boolean).join(" • ")}
        />
      </Section>

      <Section className="mt-8 rounded-[22px] border border-[#ece7de] px-6 py-6">
        <Heading className="m-0 text-[22px] font-semibold text-[#171717]">Before you send it</Heading>
        <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#52525b]">
          Pack the items unused, in their original packaging with all tags and accessories. Please hand the parcel to the
          carrier {shipBy ? `by ${shipBy}` : `within ${RETURN_SHIP_BY_DAYS} days`}. Once it arrives and we've checked it, we
          refund your original payment method and email you.
        </Text>
      </Section>
    </ReturnEmailLayout>
  )
}

export const returnLabelEmail = (props: ReturnEmailProps) => <ReturnLabelEmailComponent {...props} />

export default () => <ReturnLabelEmailComponent {...mockReturnEmail} />
