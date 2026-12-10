import { Text } from "@react-email/components"
import { describeRequestedItem, formatDate, getEmailLinks, orderNumber, RETURN_SHIP_BY_DAYS } from "../../../lib/email"
import type { ReturnEmailProps } from "../../../lib/return-email"
import { EmailLayout, ItemList, Panel, PrimaryButton } from "../email-layout"
import { previewReturn } from "../preview-data"

// Sent on order.return_requested. Return labels are emailed by staff after review, so this one only
// explains the next steps (they match the storefront's /returns page).
const nextSteps = [
  "We review your request and email you a return label, or explain why we can't accept it.",
  "Pack the items with their tags and accessories, in the original packaging where possible.",
  `Hand the parcel to the carrier within ${RETURN_SHIP_BY_DAYS} days of getting the label.`,
  "Once we've checked the items, we refund your original payment method and email you.",
]

function ReturnRequestedEmailComponent(props: ReturnEmailProps) {
  const links = getEmailLinks()
  const requestedOn = formatDate(props.return.requested_at)

  return (
    <EmailLayout
      preview={`Return request for order #${orderNumber(props.order)} received. We'll email your label after review.`}
      label="Return requested"
      heading={`We've got your return request, ${props.customer_name}`}
      intro="We'll review it and email you a return label. Please don't send anything back yet."
      facts={[{ label: "Order", value: `#${orderNumber(props.order)}` }, ...(requestedOn ? [{ label: "Requested", value: requestedOn }] : [])]}
      links={links}
    >
      <ItemList title="Items to return" items={props.return.items.map((item) => ({ ...item, detail: describeRequestedItem(item) }))} />
      <Panel title="What happens next">
        {nextSteps.map((step, index) => (
          <Text key={step} className="m-0 mt-1 text-[14px] leading-[22px] text-muted">
            {index + 1}. {step}
          </Text>
        ))}
      </Panel>
      <PrimaryButton href={links.accountOrder(props.order.id)}>View your order</PrimaryButton>
    </EmailLayout>
  )
}

export const returnRequestedEmail = (props: ReturnEmailProps) => <ReturnRequestedEmailComponent {...props} />

export default () => <ReturnRequestedEmailComponent {...previewReturn} />
