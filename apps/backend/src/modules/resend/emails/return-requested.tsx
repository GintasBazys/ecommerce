import { Text } from "react-email"
import { getEmailLinks, orderNumber } from "../../../lib/email"
import type { ReturnEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { RETURN_SHIP_BY_DAYS } from "../../../lib/return-policy"
import { EmailLayout, ReturnItemList, Panel, PrimaryButton } from "../email-layout"
import { previewReturn } from "../preview-data"

// Sent on order.return_requested. Return labels are emailed by staff after review, so this one only
// explains the next steps (they match the storefront's /returns page).
export const subject = ({ order, locale }: ReturnEmailProps) => emailText(locale).returnRequested.subject(String(orderNumber(order)))

export default function ReturnRequestedEmail(props: ReturnEmailProps) {
  const { locale } = props
  const { returnRequested: t, layout } = emailText(locale)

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
      <ReturnItemList title={t.items} items={props.return.items} />
      <Panel title={t.nextTitle}>
        {t.nextSteps(RETURN_SHIP_BY_DAYS).map((step, index) => (
          <Text key={step} className="m-0 mt-1 text-[14px] leading-[22px] text-muted">
            {index + 1}. {step}
          </Text>
        ))}
      </Panel>
      <PrimaryButton href={getEmailLinks(locale).accountOrder(props.order.id)}>{layout.viewYourOrder}</PrimaryButton>
    </EmailLayout>
  )
}

ReturnRequestedEmail.PreviewProps = previewReturn
