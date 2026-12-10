import { Link } from "@react-email/components"
import { type CustomerWelcomeEmailProps, STORE_NAME } from "../../../lib/email"
import { EmailLayout, Paragraph, PrimaryButton } from "../email-layout"
import { previewCustomerWelcome } from "../preview-data"

// Sent on customer.created for customers who registered (src/subscribers/customer-created.ts).
export const subject = () => `Welcome to ${STORE_NAME}`

export default function CustomerWelcomeEmail({ first_name, shop_url, account_url }: CustomerWelcomeEmailProps) {
  return (
    <EmailLayout
      preview="Your account is ready: faster checkout, order tracking, returns and a wishlist."
      label="Welcome"
      heading={first_name ? `Welcome, ${first_name}` : "Welcome"}
      intro={`Your ${STORE_NAME} account is ready. Check out faster, track orders, start returns and keep a wishlist.`}
    >
      <PrimaryButton href={shop_url}>Start shopping</PrimaryButton>
      <Paragraph>
        Update your details any time in{" "}
        <Link href={account_url} className="text-brand underline">
          your account
        </Link>
        . Didn't sign up? Reply to this email and we'll look into it.
      </Paragraph>
    </EmailLayout>
  )
}

CustomerWelcomeEmail.PreviewProps = previewCustomerWelcome
