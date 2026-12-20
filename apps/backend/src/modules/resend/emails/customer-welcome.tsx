import { Link } from "react-email"
import { getEmailLinks } from "../../../lib/email"
import { STORE_NAME } from "../../../lib/shop"
import type { CustomerWelcomeEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, Paragraph, PrimaryButton } from "../email-layout"
import { previewCustomerWelcome } from "../preview-data"

// Sent on customer.created for customers who registered (src/subscribers/customer-created.ts), in the
// language they signed up in.
export const subject = ({ locale }: CustomerWelcomeEmailProps) => emailText(locale).customerWelcome.subject(STORE_NAME)

export default function CustomerWelcomeEmail({ first_name, locale }: CustomerWelcomeEmailProps) {
  const links = getEmailLinks(locale)
  const { customerWelcome: t, layout } = emailText(locale)

  return (
    <EmailLayout locale={locale} preview={t.preview} label={t.label} heading={t.heading(first_name ?? null)} intro={t.intro(STORE_NAME)}>
      <PrimaryButton href={links.shop}>{layout.startShopping}</PrimaryButton>
      <Paragraph>
        {t.detailsBefore}
        <Link href={links.account} className="text-accent underline">
          {t.yourAccount}
        </Link>
        {t.detailsAfter}
      </Paragraph>
    </EmailLayout>
  )
}

CustomerWelcomeEmail.PreviewProps = previewCustomerWelcome
