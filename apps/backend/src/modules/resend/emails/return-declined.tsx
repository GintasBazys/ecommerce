import { getEmailLinks, orderNumber } from "../../../lib/email"
import type { ReturnEmailProps } from "../../../lib/return-email"
import { EmailLayout, ItemList, Panel, Paragraph, PrimaryButton } from "../email-layout"
import { previewReturn } from "../preview-data"
import { describeRequestedItem } from "../return-items"

// Sent when staff decline a return request in the admin, with their reason
// (src/api/admin/return-requests/[id]/decline → src/workflows/review-return.ts).
export const subject = ({ order }: ReturnEmailProps) => `About your return request (order #${orderNumber(order)})`

export default function ReturnDeclinedEmail(props: ReturnEmailProps) {
  return (
    <EmailLayout
      preview={`We couldn't accept your return request for order #${orderNumber(props.order)}.`}
      label="Return declined"
      heading={`We couldn't accept your return, ${props.customer_name}`}
      intro="Please don't send these items back."
      order={props.order}
      date={{ label: "Requested", iso: props.return.requested_at }}
    >
      <Panel title="Reason" tinted>
        <Paragraph>{props.return.decline_reason || "The items don't meet our return conditions."}</Paragraph>
        <Paragraph>Think this is a mistake? Reply to this email and we'll take another look.</Paragraph>
      </Panel>
      <ItemList title="Items in the request" items={props.return.items.map((item) => ({ ...item, detail: describeRequestedItem(item) }))} />
      <PrimaryButton href={getEmailLinks().accountOrder(props.order.id)}>View your order</PrimaryButton>
    </EmailLayout>
  )
}

ReturnDeclinedEmail.PreviewProps = previewReturn
