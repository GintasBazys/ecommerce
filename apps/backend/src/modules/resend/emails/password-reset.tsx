import {
  Body,
  Button,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Section,
  Tailwind,
  Text,
} from "@react-email/components"

type PasswordResetEmailProps = {
  reset_url: string
  email?: string
}

const storeUrl = "https://medusa-commerce.de"

function PasswordResetEmailComponent({ reset_url, email }: PasswordResetEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Reset your Medusa Commerce password</Preview>
      <Tailwind>
        <Body className="mx-auto my-0 bg-[#f5f1eb] px-4 py-8 font-sans">
          <Container className="mx-auto my-0 max-w-[560px] overflow-hidden rounded-[28px] bg-white">
            <Section className="bg-[#171717] px-8 py-7 text-white">
              <div style={{ display: "inline-block", backgroundColor: "#ffffff", borderRadius: "18px", padding: "16px 20px" }}>
                <Img
                  className="block"
                  src={`${storeUrl}/images/logo.svg`}
                  alt="Medusa Commerce"
                  width="144"
                  height="32"
                />
              </div>
              <Text className="m-0 mt-8 text-[11px] uppercase tracking-[0.24em] text-[#d6c4aa]">
                Account security
              </Text>
              <Heading className="m-0 mt-3 text-[34px] font-semibold leading-[1.15] text-white">
                Reset your password
              </Heading>
              <Text className="m-0 mt-4 text-[16px] leading-[28px] text-[#d4d4d8]">
                Keep your account secure and get back to shopping with the same calm,
                polished experience as the storefront.
              </Text>
            </Section>

            <Container className="px-8 py-8">
              <Section>
                <Text className="m-0 text-[15px] leading-[28px] text-[#171717]">
                  Hello{email ? ` ${email}` : ""},
                </Text>
                <Text className="m-0 mt-4 text-[15px] leading-[28px] text-[#52525b]">
                  We received a request to reset your password. Use the secure link below to
                  choose a new one.
                </Text>
              </Section>

              <Section className="mt-8 rounded-[22px] bg-[#faf8f4] px-6 py-6 text-center">
                <Button
                  className="rounded-[999px] bg-[#171717] px-6 py-4 text-[14px] font-semibold text-white no-underline"
                  href={reset_url}
                >
                  Create new password
                </Button>
                <Text className="m-0 mt-4 text-[13px] leading-[22px] text-[#71717a]">
                  This secure link will expire soon for safety.
                </Text>
              </Section>

              <Section className="mt-8 rounded-[22px] border border-[#ece7de] px-6 py-6">
                <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#71717a]">
                  Manual reset link
                </Text>
                <Text className="m-0 mt-3 text-[14px] leading-[24px] text-[#52525b]">
                  If the button does not open correctly, copy and paste this URL into your
                  browser:
                </Text>
                <Link
                  href={reset_url}
                  className="mt-3 block break-all text-[14px] leading-[24px] text-[#171717] underline"
                >
                  {reset_url}
                </Link>
              </Section>

              <Section className="mt-8">
                <Text className="m-0 text-[14px] leading-[24px] text-[#71717a]">
                  If you did not request a password reset, you can safely ignore this email and
                  your password will remain unchanged.
                </Text>
              </Section>

              <Section className="mt-8 rounded-[22px] bg-[#171717] px-6 py-6">
                <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#d6c4aa]">
                  Need support?
                </Text>
                <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#d4d4d8]">
                  For account access help, reply to this email or contact admin@medusa-commerce.de.
                </Text>
              </Section>

              <Section className="mt-8 border-t border-[#ece7de] pt-6">
                <Text className="m-0 text-[12px] leading-[20px] text-[#a1a1aa]">
                  © {new Date().getFullYear()} Medusa Commerce. All rights reserved.
                </Text>
              </Section>
            </Container>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}

export const passwordResetEmail = (props: PasswordResetEmailProps) => (
  <PasswordResetEmailComponent {...props} />
)

const mockPasswordReset: PasswordResetEmailProps = {
  reset_url: "https://medusa-commerce.de/reset-password?token=sample-reset-token-123",
  email: "user@example.com",
}

export default () => <PasswordResetEmailComponent {...mockPasswordReset} />
