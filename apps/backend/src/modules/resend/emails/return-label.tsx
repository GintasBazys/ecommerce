import { formatDate, orderNumber } from "../../../lib/email"
import type { ReturnEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { RETURN_SHIP_BY_DAYS } from "../../../lib/return-policy"
import { EmailLayout, FallbackLink, ReturnItemList, Panel, Paragraph, PrimaryButton } from "../email-layout"
import { previewReturn } from "../preview-data"

// Sent when staff approve a return request by uploading its label in the admin
// (src/api/admin/return-requests/[id]/label → src/workflows/review-return.ts).
export const subject = ({ order, locale }: ReturnEmailProps) => emailText(locale).returnLabel.subject(String(orderNumber(order)))

export default function ReturnLabelEmail(props: ReturnEmailProps) {
  const { locale } = props
  const t = emailText(locale).returnLabel
  const shipBy = formatDate(props.return.ship_by, locale)
  const labelUrl = props.return.label_url

  return (
    <EmailLayout
      locale={locale}
      preview={t.preview(String(orderNumber(props.order)), shipBy)}
      label={t.label}
      heading={t.heading(props.customer_name)}
      intro={t.intro}
      order={props.order}
      date={{ label: t.date, iso: props.return.ship_by }}
    >
      {labelUrl ? (
        <>
          <PrimaryButton href={labelUrl}>{t.download}</PrimaryButton>
          <FallbackLink href={labelUrl} />
        </>
      ) : null}
      <ReturnItemList title={t.items} items={props.return.items} />
      <Panel title={t.beforeTitle}>
        <Paragraph>{t.before(shipBy ? t.shipByDate(shipBy) : t.shipWithin(RETURN_SHIP_BY_DAYS))}</Paragraph>
      </Panel>
    </EmailLayout>
  )
}

ReturnLabelEmail.PreviewProps = previewReturn
