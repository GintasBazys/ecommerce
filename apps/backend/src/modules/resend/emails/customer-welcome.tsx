import { Body, Button, Container, Head, Heading, Html, Preview, Section, Tailwind, Text } from "@react-email/components"
import { BrandWordmark } from "../brand-wordmark"

export type CustomerWelcomeEmailProps = { first_name?: string | null; shop_url: string; account_url: string }

function CustomerWelcomeEmailComponent({ first_name, shop_url, account_url }: CustomerWelcomeEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>Your Medusa Commerce account is ready</Preview>
      <Tailwind>
        <Body className="mx-auto my-0 bg-[#f5f1eb] px-4 py-8 font-sans">
          <Container className="mx-auto my-0 max-w-[560px] overflow-hidden rounded-[28px] bg-white">
            <Section className="bg-[#171717] px-8 py-7 text-white">
              <BrandWordmark />
              <Text className="m-0 mt-8 text-[11px] uppercase tracking-[0.24em] text-[#d6c4aa]">
                Welcome
              </Text>
              <Heading className="m-0 mt-3 text-[34px] font-semibold leading-[1.15] text-white">
                Your account is ready
              </Heading>
              <Text className="m-0 mt-4 text-[16px] leading-[28px] text-[#d4d4d8]">
                Thanks for joining Medusa Commerce.
              </Text>
            </Section>

            <Container className="px-8 py-8">
              <Section>
                <Text className="m-0 text-[15px] leading-[28px] text-[#171717]">
                  Hello{first_name ? ` ${first_name}` : ""},
                </Text>
                <Text className="m-0 mt-4 text-[15px] leading-[28px] text-[#52525b]">
                  Your account lets you check out faster with saved details, follow your orders and keep a
                  wishlist of the things you love.
                </Text>
              </Section>

              <Section className="mt-8 rounded-[22px] bg-[#faf8f4] px-6 py-6 text-center">
                <Button
                  className="rounded-[999px] bg-[#171717] px-6 py-4 text-[14px] font-semibold text-white no-underline"
                  href={shop_url}
                >
                  Start shopping
                </Button>
                <Text className="m-0 mt-4 text-[13px] leading-[22px] text-[#71717a]">
                  Manage your details any time in <a href={account_url} className="text-[#171717] underline">your account</a>.
                </Text>
              </Section>

              <Section className="mt-8">
                <Text className="m-0 text-[14px] leading-[24px] text-[#71717a]">
                  If you did not create this account, reply to this email or contact admin@medusa-commerce.de.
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

export const customerWelcomeEmail = (props: CustomerWelcomeEmailProps) => <CustomerWelcomeEmailComponent {...props} />

const mockCustomerWelcome: CustomerWelcomeEmailProps = {
  first_name: "Ada",
  shop_url: "https://medusa-commerce.de",
  account_url: "https://medusa-commerce.de/account",
}

export default () => <CustomerWelcomeEmailComponent {...mockCustomerWelcome} />
