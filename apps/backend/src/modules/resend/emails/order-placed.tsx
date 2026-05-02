import {
  Body,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Link,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "@react-email/components"
import { BigNumberValue, CustomerDTO, OrderDTO } from "@medusajs/framework/types"

type OrderPlacedEmailProps = {
  order: OrderDTO & {
    customer?: CustomerDTO
  }
  email_banner?: {
    body: string
    title: string
    url: string
  }
}

const storeUrl = "https://medusa-commerce.de"
const supportEmail = "admin@medusa-commerce.de"

function OrderPlacedEmailComponent({ order, email_banner }: OrderPlacedEmailProps) {
  const formatter = new Intl.NumberFormat([], {
    style: "currency",
    currencyDisplay: "narrowSymbol",
    currency: order.currency_code,
  })

  const formatPrice = (price: BigNumberValue) => {
    if (typeof price === "number") {
      return formatter.format(price)
    }

    if (typeof price === "string") {
      return formatter.format(parseFloat(price))
    }

    return price?.toString() || ""
  }

  const customerName =
    order.customer?.first_name ||
    order.shipping_address?.first_name ||
    order.email?.split("@")[0] ||
    "there"

  const shippingAddress = [
    order.shipping_address?.address_1,
    order.shipping_address?.address_2,
    order.shipping_address?.postal_code,
    order.shipping_address?.city,
    order.shipping_address?.country_code?.toUpperCase(),
  ]
    .filter(Boolean)
    .join(", ")

  return (
    <Tailwind>
      <Html className="bg-[#f5f1eb] font-sans">
        <Head />
        <Preview>Your Medusa Commerce order is confirmed</Preview>
        <Body className="mx-auto my-0 w-full bg-[#f5f1eb] py-8">
          <Container className="mx-auto w-full max-w-2xl overflow-hidden rounded-[28px] bg-white">
            <Section className="bg-[#171717] px-8 py-7 text-white">
              <Row>
                <Column align="left">
                  <div style={{ display: "inline-block", backgroundColor: "#ffffff", borderRadius: "18px", padding: "16px 20px" }}>
                    <Img
                      className="block"
                      src={`${storeUrl}/images/logo.svg`}
                      alt="Medusa Commerce"
                      width="144"
                      height="32"
                    />
                  </div>
                </Column>
                <Column align="right">
                  <Text className="m-0 text-[12px] uppercase tracking-[0.24em] text-[#d6c4aa]">
                    Order confirmed
                  </Text>
                </Column>
              </Row>
              <Heading className="m-0 mt-8 text-[34px] font-semibold leading-[1.15] text-white">
                Thank you, {customerName}.
              </Heading>
              <Text className="m-0 mt-4 text-[16px] leading-[28px] text-[#d4d4d8]">
                Your order has been received and is now being prepared with the same calm,
                premium care as the storefront experience.
              </Text>
              <Row className="mt-7">
                <Column>
                  <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#a1a1aa]">
                    Order number
                  </Text>
                  <Text className="m-0 mt-2 text-[18px] font-semibold text-white">#{order.display_id}</Text>
                </Column>
                <Column>
                  <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#a1a1aa]">
                    Order total
                  </Text>
                  <Text className="m-0 mt-2 text-[18px] font-semibold text-white">
                    {formatPrice(order.total)}
                  </Text>
                </Column>
              </Row>
            </Section>

            <Container className="px-8 py-8">
              {email_banner ? (
                <Section
                  className="mb-8 rounded-[22px] px-6 py-5"
                  style={{ backgroundColor: "#efe5d8" }}
                >
                  <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#7c5a2e]">
                    Featured update
                  </Text>
                  <Heading className="m-0 mt-3 text-[24px] font-semibold leading-[1.25] text-[#171717]">
                    {email_banner.title}
                  </Heading>
                  <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#52525b]">
                    {email_banner.body}
                  </Text>
                  <Text className="m-0 mt-4">
                    <Link href={email_banner.url} className="text-[14px] font-semibold text-[#171717] underline">
                      Explore now
                    </Link>
                  </Text>
                </Section>
              ) : null}

              <Section className="rounded-[22px] border border-[#ece7de] bg-[#faf8f4] px-6 py-6">
                <Row>
                  <Column>
                    <Heading className="m-0 text-[24px] font-semibold text-[#171717]">
                      Order details
                    </Heading>
                  </Column>
                  <Column align="right">
                    <Text className="m-0 text-[13px] text-[#6b7280]">{order.items?.length || 0} item(s)</Text>
                  </Column>
                </Row>

                {order.items?.map((item) => (
                  <Section key={item.id} className="border-b border-[#e7e1d7] py-5 last:border-b-0">
                    <Row>
                      <Column className="w-[108px] align-top">
                        <Img
                          src={item.thumbnail || `${storeUrl}/images/hero-main.jpg`}
                          alt={item.product_title || "Product image"}
                          width="96"
                          height="96"
                          className="rounded-[18px] object-cover"
                        />
                      </Column>
                      <Column className="pl-4 align-top">
                        <Text className="m-0 text-[17px] font-semibold leading-[24px] text-[#171717]">
                          {item.product_title}
                        </Text>
                        <Text className="m-0 mt-1 text-[14px] leading-[22px] text-[#71717a]">
                          {item.variant_title || "Selected variant"}
                          {item.quantity ? ` • Qty ${item.quantity}` : ""}
                        </Text>
                        <Text className="m-0 mt-3 text-[16px] font-semibold text-[#171717]">
                          {formatPrice(item.total)}
                        </Text>
                      </Column>
                    </Row>
                  </Section>
                ))}
              </Section>

              <Section className="mt-8 rounded-[22px] border border-[#ece7de] px-6 py-6">
                <Heading className="m-0 text-[24px] font-semibold text-[#171717]">Summary</Heading>
                <Row className="mt-5 text-[#52525b]">
                  <Column className="w-1/2">
                    <Text className="m-0 text-[15px]">Subtotal</Text>
                  </Column>
                  <Column className="w-1/2 text-right">
                    <Text className="m-0 text-[15px]">{formatPrice(order.item_total)}</Text>
                  </Column>
                </Row>
                {order.shipping_methods?.map((method) => (
                  <Row className="mt-3 text-[#52525b]" key={method.id}>
                    <Column className="w-1/2">
                      <Text className="m-0 text-[15px]">{method.name}</Text>
                    </Column>
                    <Column className="w-1/2 text-right">
                      <Text className="m-0 text-[15px]">{formatPrice(method.total)}</Text>
                    </Column>
                  </Row>
                ))}
                <Row className="mt-3 text-[#52525b]">
                  <Column className="w-1/2">
                    <Text className="m-0 text-[15px]">Tax</Text>
                  </Column>
                  <Column className="w-1/2 text-right">
                    <Text className="m-0 text-[15px]">{formatPrice(order.tax_total || 0)}</Text>
                  </Column>
                </Row>
                <Row className="mt-5 border-t border-[#ece7de] pt-5 text-[#171717]">
                  <Column className="w-1/2">
                    <Text className="m-0 text-[16px] font-semibold">Total</Text>
                  </Column>
                  <Column className="w-1/2 text-right">
                    <Text className="m-0 text-[18px] font-semibold">{formatPrice(order.total)}</Text>
                  </Column>
                </Row>
              </Section>

              <Section className="mt-8 rounded-[22px] bg-[#171717] px-6 py-6 text-white">
                <Heading className="m-0 text-[22px] font-semibold text-white">
                  Need anything before delivery?
                </Heading>
                <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#d4d4d8]">
                  For product questions, address changes, or order updates, reply to this email
                  or contact us directly.
                </Text>
                <Text className="m-0 mt-5 text-[14px] leading-[24px] text-white">{supportEmail}</Text>
                <Text className="m-0 text-[14px] leading-[24px] text-white">+370 600 00000</Text>
              </Section>

              {shippingAddress ? (
                <Section className="mt-8">
                  <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#71717a]">
                    Shipping address
                  </Text>
                  <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#171717]">
                    {shippingAddress}
                  </Text>
                </Section>
              ) : null}

              <Section className="mt-8 border-t border-[#ece7de] pt-6">
                <Text className="m-0 text-[13px] leading-[22px] text-[#71717a]">Order token: {order.id}</Text>
                <Text className="m-0 mt-2 text-[13px] leading-[22px] text-[#71717a]">
                  Medusa Commerce, curated essentials with a calmer premium shopping experience.
                </Text>
                <Text className="m-0 mt-2 text-[12px] leading-[20px] text-[#a1a1aa]">
                  © {new Date().getFullYear()} Medusa Commerce. All rights reserved.
                </Text>
              </Section>
            </Container>
          </Container>
        </Body>
      </Html>
    </Tailwind>
  )
}

export const orderPlacedEmail = (props: OrderPlacedEmailProps) => (
  <OrderPlacedEmailComponent {...props} />
)

const mockOrder: OrderPlacedEmailProps = {
  order: {
    id: "order_01JSNXDH9BPJWWKVW03B9E9KW8",
    display_id: 1042,
    email: "customer@example.com",
    currency_code: "EUR",
    total: 387.2,
    item_total: 352,
    tax_total: 35.2,
    shipping_address: {
      first_name: "Alex",
      address_1: "Gedimino pr",
      postal_code: "01103",
      city: "Vilnius",
      country_code: "lt",
    },
    items: [
      {
        id: "item_1",
        product_title: "Linen Pants",
        variant_title: "L",
        quantity: 1,
        total: 352,
        thumbnail: `${storeUrl}/images/hero-main.jpg`,
      },
    ],
    shipping_methods: [
      {
        id: "ship_1",
        name: "Express delivery",
        total: 0,
      },
    ],
    customer: {
      id: "cus_1",
      first_name: "Alex",
      email: "customer@example.com",
    },
  } as OrderDTO & { customer?: CustomerDTO },
  email_banner: {
    title: "Fresh arrivals with the same premium tone",
    body: "Explore new curated picks, selective offers, and a calmer browsing rhythm across the store.",
    url: `${storeUrl}/category/all-products`,
  },
}

export default () => <OrderPlacedEmailComponent {...mockOrder} />
