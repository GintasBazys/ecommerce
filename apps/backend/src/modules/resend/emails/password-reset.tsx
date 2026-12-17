import { STORE_NAME } from "../../../lib/email"
import type { PasswordResetEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, FallbackLink, Paragraph, PrimaryButton } from "../email-layout"
import { previewPasswordReset } from "../preview-data"

// Sent on auth.password_reset (src/subscribers/handle-reset.ts). The link works once, for 15 minutes
// (PASSWORD_RESET_TOKEN_TTL_SECONDS).
export const subject = ({ locale }: PasswordResetEmailProps) => emailText(locale).passwordReset.subject(STORE_NAME)

export default function PasswordResetEmail({ reset_url, locale }: PasswordResetEmailProps) {
  const t = emailText(locale).passwordReset

  return (
    <EmailLayout locale={locale} preview={t.preview} label={t.label} heading={t.heading} intro={t.intro}>
      <PrimaryButton href={reset_url}>{t.button}</PrimaryButton>
      <FallbackLink href={reset_url} />
      <Paragraph>{t.notYou}</Paragraph>
    </EmailLayout>
  )
}

PasswordResetEmail.PreviewProps = previewPasswordReset
