import type { BackInStockEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, FallbackLink, Paragraph, PrimaryButton } from "../email-layout"
import { previewBackInStock } from "../preview-data"

// Medusa's name for the single variant of a product without options; it tells the customer nothing.
const DEFAULT_VARIANT_TITLE = "Default variant"

// Sent by src/workflows/process-restock-requests.ts when a watched variant can be ordered again, in
// the language the alert was requested in.
export const subject = ({ product_title, locale }: BackInStockEmailProps) => emailText(locale).backInStock.subject(product_title)

export default function BackInStockEmail({ product_title, variant_title, product_url, locale }: BackInStockEmailProps) {
  const t = emailText(locale).backInStock
  const product = `${product_title}${variant_title && variant_title !== DEFAULT_VARIANT_TITLE ? ` (${variant_title})` : ""}`

  return (
    <EmailLayout locale={locale} preview={t.preview(product)} label={t.label} heading={t.heading(product_title)} intro={t.intro(product)}>
      <PrimaryButton href={product_url}>{t.button}</PrimaryButton>
      <FallbackLink href={product_url} />
      <Paragraph>{t.oneTime}</Paragraph>
    </EmailLayout>
  )
}

BackInStockEmail.PreviewProps = previewBackInStock
