import { describeReceivedItem, formatDate, formatPrice, getEmailLinks, orderNumber } from "../../../lib/email"
import type { ReturnEmailProps } from "../../../lib/return-email"
import { EmailLayout, ItemList, Panel, Paragraph, PrimaryButton } from "../email-layout"
import { previewReturn } from "../preview-data"

// Sent on order.return_received, once staff have marked the items as received in the admin. Staff
// refund afterwards (or sometimes before the parcel arrives), so it covers both.
function ReturnReceivedEmailComponent(props: ReturnEmailProps) {
  const links = getEmailLinks()
  const refunded = props.refunded_total
  const receivedOn = formatDate(props.return.received_at)

  return (
    <EmailLayout
      preview={`Your return for order #${orderNumber(props.order)} has arrived and been checked in.`}
      label="Return received"
      heading={`Your return has arrived, ${props.customer_name}`}
      intro="We've received and checked in the items below."
      facts={[{ label: "Order", value: `#${orderNumber(props.order)}` }, ...(receivedOn ? [{ label: "Received", value: receivedOn }] : [])]}
      links={links}
    >
      <Panel title="Your refund" tinted>
        <Paragraph>
          {refunded > 0
            ? `We've refunded ${formatPrice(refunded, props.order.currency_code)} to your original payment method. Your bank may take a few business days to show it.`
            : "We'll refund your original payment method and email you when it's on its way."}
        </Paragraph>
      </Panel>
      <ItemList title="Items received" items={props.return.items.map((item) => ({ ...item, detail: describeReceivedItem(item) }))} />
      <PrimaryButton href={links.accountOrder(props.order.id)}>View your order</PrimaryButton>
    </EmailLayout>
  )
}

export const returnReceivedEmail = (props: ReturnEmailProps) => <ReturnReceivedEmailComponent {...props} />

export default () => <ReturnReceivedEmailComponent {...previewReturn} />
