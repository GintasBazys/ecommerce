import { getEmailLinks, orderNumber } from "../../../lib/email"
import type { ReturnEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, Panel, Paragraph, PrimaryButton, ReturnItemList } from "../email-layout"
import { previewReturn } from "../preview-data"

// Sent when staff decline a return request in the admin, with their reason
// (src/api/admin/return-requests/[id]/decline → src/workflows/review-return.ts). The reason is shown
// as staff wrote it.
export const subject = ({ order, locale }: ReturnEmailProps) => emailText(locale).returnDeclined.subject(String(orderNumber(order)))

export default function ReturnDeclinedEmail(props: ReturnEmailProps) {
  const { locale } = props
  const { returnDeclined: t, layout } = emailText(locale)

  return (
    <EmailLayout
      locale={locale}
      preview={t.preview(String(orderNumber(props.order)))}
      label={t.label}
      heading={t.heading(props.customer_name)}
      intro={t.intro}
      order={props.order}
      date={{ label: t.date, iso: props.return.requested_at }}
    >
      <Panel title={t.reasonTitle} tinted>
        <Paragraph>{props.return.decline_reason || t.defaultReason}</Paragraph>
        <Paragraph>{t.mistake}</Paragraph>
      </Panel>
      <ReturnItemList title={t.items} items={props.return.items} />
      <PrimaryButton href={getEmailLinks(locale).accountOrder(props.order.id)}>{layout.viewYourOrder}</PrimaryButton>
    </EmailLayout>
  )
}

ReturnDeclinedEmail.PreviewProps = previewReturn
