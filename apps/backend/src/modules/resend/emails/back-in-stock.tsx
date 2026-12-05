import { Body, Button, Container, Head, Heading, Html, Link, Preview, Section, Tailwind, Text } from "@react-email/components"
import { BrandWordmark } from "../brand-wordmark"

export type BackInStockEmailProps = { product_title: string; variant_title: string; product_url: string }

// Medusa's name for the single variant of a product without options; it tells the customer nothing.
const DEFAULT_VARIANT_TITLE = "Default variant"

function BackInStockEmailComponent({ product_title, variant_title, product_url }: BackInStockEmailProps) {
  const showVariant = variant_title && variant_title !== DEFAULT_VARIANT_TITLE

  return (
    <Html>
      <Head />
      <Preview>{`${product_title} is back in stock`}</Preview>
      <Tailwind>
        <Body className="mx-auto my-0 bg-[#f5f1eb] px-4 py-8 font-sans">
          <Container className="mx-auto my-0 max-w-[560px] overflow-hidden rounded-[28px] bg-white">
            <Section className="bg-[#171717] px-8 py-7 text-white">
              <BrandWordmark />
              <Text className="m-0 mt-8 text-[11px] uppercase tracking-[0.24em] text-[#d6c4aa]">
                Back in stock
              </Text>
              <Heading className="m-0 mt-3 text-[34px] font-semibold leading-[1.15] text-white">
                It's available again
              </Heading>
              <Text className="m-0 mt-4 text-[16px] leading-[28px] text-[#d4d4d8]">
                The item you asked us to watch can be ordered again.
              </Text>
            </Section>

            <Container className="px-8 py-8">
              <Section className="rounded-[22px] bg-[#faf8f4] px-6 py-6 text-center">
                <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#71717a]">
                  Your item
                </Text>
                <Text className="m-0 mt-3 text-[20px] font-semibold leading-[28px] text-[#171717]">
                  {product_title}
                </Text>
                {showVariant && (
                  <Text className="m-0 mt-1 text-[14px] leading-[22px] text-[#52525b]">{variant_title}</Text>
                )}
                <Button
                  className="mt-6 rounded-[999px] bg-[#171717] px-6 py-4 text-[14px] font-semibold text-white no-underline"
                  href={product_url}
                >
                  View product
                </Button>
                <Text className="m-0 mt-4 text-[13px] leading-[22px] text-[#71717a]">
                  Stock is not reserved and can sell out again.
                </Text>
              </Section>

              <Section className="mt-8 rounded-[22px] border border-[#ece7de] px-6 py-6">
                <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#71717a]">
                  Product link
                </Text>
                <Text className="m-0 mt-3 text-[14px] leading-[24px] text-[#52525b]">
                  If the button does not open correctly, copy and paste this URL into your browser:
                </Text>
                <Link href={product_url} className="mt-3 block break-all text-[14px] leading-[24px] text-[#171717] underline">
                  {product_url}
                </Link>
              </Section>

              <Section className="mt-8">
                <Text className="m-0 text-[14px] leading-[24px] text-[#71717a]">
                  You received this one-time alert because you asked to be notified when this item was back in
                  stock. We will not email you about it again.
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

export const backInStockEmail = (props: BackInStockEmailProps) => <BackInStockEmailComponent {...props} />

const mockBackInStock: BackInStockEmailProps = {
  product_title: "Linen Pants",
  variant_title: "L",
  product_url: "https://medusa-commerce.de/product/linen-pants?variant=variant_123",
}

export default () => <BackInStockEmailComponent {...mockBackInStock} />
