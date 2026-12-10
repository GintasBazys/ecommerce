import { formatDate, orderNumber } from "../../../lib/email"
import type { ReturnEmailProps } from "../../../lib/return-email"
import { RETURN_SHIP_BY_DAYS } from "../../../lib/return-policy"
import { EmailLayout, FallbackLink, ItemList, Panel, Paragraph, PrimaryButton } from "../email-layout"
import { previewReturn } from "../preview-data"
import { describeRequestedItem } from "../return-items"

// Sent when staff approve a return request by uploading its label in the admin
// (src/api/admin/return-requests/[id]/label → src/workflows/review-return.ts).
export const subject = ({ order }: ReturnEmailProps) => `Your return label is ready (order #${orderNumber(order)})`

export default function ReturnLabelEmail(props: ReturnEmailProps) {
  const shipBy = formatDate(props.return.ship_by)
  const labelUrl = props.return.label_url

  return (
    <EmailLayout
      preview={`Return approved for order #${orderNumber(props.order)}. Print your label${shipBy ? ` and send it by ${shipBy}` : ""}.`}
      label="Return approved"
      heading={`Your return label is ready, ${props.customer_name}`}
      intro="Print the label, attach it to the parcel and hand it to the carrier."
      order={props.order}
      date={{ label: "Send by", iso: props.return.ship_by }}
    >
      {labelUrl ? (
        <>
          <PrimaryButton href={labelUrl}>Download return label</PrimaryButton>
          <FallbackLink href={labelUrl} />
        </>
      ) : null}
      <ItemList title="Items to send back" items={props.return.items.map((item) => ({ ...item, detail: describeRequestedItem(item) }))} />
      <Panel title="Before you send it">
        <Paragraph>
          Pack the items unused, with all tags and accessories. Hand the parcel to the carrier{" "}
          {shipBy ? `by ${shipBy}` : `within ${RETURN_SHIP_BY_DAYS} days`}. We refund your original payment method once
          we've checked it, and email you.
        </Paragraph>
      </Panel>
    </EmailLayout>
  )
}

ReturnLabelEmail.PreviewProps = previewReturn
