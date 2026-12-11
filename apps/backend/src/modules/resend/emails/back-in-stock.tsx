import type { BackInStockEmailProps } from "../../../lib/email-props"
import { EmailLayout, FallbackLink, Paragraph, PrimaryButton } from "../email-layout"
import { previewBackInStock } from "../preview-data"

// Medusa's name for the single variant of a product without options; it tells the customer nothing.
const DEFAULT_VARIANT_TITLE = "Default variant"

// Sent by src/workflows/process-restock-requests.ts when a watched variant can be ordered again.
export const subject = ({ product_title }: BackInStockEmailProps) => `${product_title} is back in stock`

export default function BackInStockEmail({ product_title, variant_title, product_url }: BackInStockEmailProps) {
  const variant = variant_title && variant_title !== DEFAULT_VARIANT_TITLE ? ` (${variant_title})` : ""

  return (
    <EmailLayout
      preview={`${product_title}${variant} can be ordered again. Stock isn't reserved.`}
      label="Back in stock"
      heading={`${product_title} is back`}
      intro={`${product_title}${variant} can be ordered again. Stock isn't reserved and can sell out.`}
    >
      <PrimaryButton href={product_url}>Shop now</PrimaryButton>
      <FallbackLink href={product_url} />
      <Paragraph>You asked us to tell you when this item was back. This is a one-time alert.</Paragraph>
    </EmailLayout>
  )
}

BackInStockEmail.PreviewProps = previewBackInStock
