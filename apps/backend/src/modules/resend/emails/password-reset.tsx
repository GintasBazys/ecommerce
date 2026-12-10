import type { PasswordResetEmailProps } from "../../../lib/email"
import { EmailLayout, FallbackLink, Paragraph, PrimaryButton } from "../email-layout"
import { previewPasswordReset } from "../preview-data"

// Sent on auth.password_reset (src/subscribers/handle-reset.ts). The link works once, for 15 minutes
// (PASSWORD_RESET_TOKEN_TTL_SECONDS).
function PasswordResetEmailComponent({ reset_url }: PasswordResetEmailProps) {
  return (
    <EmailLayout
      preview="Use this link within 15 minutes to choose a new password."
      label="Account security"
      heading="Reset your password"
      intro="Choose a new password with the button below. The link works once and expires after 15 minutes."
    >
      <PrimaryButton href={reset_url}>Choose a new password</PrimaryButton>
      <FallbackLink href={reset_url} />
      <Paragraph>Didn't ask for this? Ignore this email; your password stays the same.</Paragraph>
    </EmailLayout>
  )
}

export const passwordResetEmail = (props: PasswordResetEmailProps) => <PasswordResetEmailComponent {...props} />

export default () => <PasswordResetEmailComponent {...previewPasswordReset} />
