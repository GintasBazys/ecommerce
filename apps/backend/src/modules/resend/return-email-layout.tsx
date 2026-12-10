import type { ReactNode } from "react"
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "@react-email/components"
import { BrandWordmark } from "./brand-wordmark"
import { type EmailOrder, orderNumber, type ReturnEmailItem, type ReturnEmailProps } from "../../lib/return-email"

// Layout and pieces shared by the return and refund emails (emails/return-*.tsx, emails/order-refunded.tsx), styled like
// emails/order-placed.tsx. Kept outside emails/ so the React Email preview doesn't list it as an email.

export const storeUrl = "https://medusa-commerce.de"
export const supportEmail = "admin@medusa-commerce.de"

export const formatPrice = (amount: number, currencyCode: string) =>
  new Intl.NumberFormat([], { style: "currency", currencyDisplay: "narrowSymbol", currency: currencyCode }).format(amount)

export const formatDate = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso)) : null

type ReturnEmailLayoutProps = {
  order: EmailOrder
  preview: string
  label: string
  heading: string
  intro: string
  dateLabel: string
  date: string | null
  children: ReactNode
}

export function ReturnEmailLayout({ order, preview, label, heading, intro, dateLabel, date, children }: ReturnEmailLayoutProps) {
  const orderUrl = `${storeUrl}/account/orders/${encodeURIComponent(order.id)}`

  return (
    <Tailwind>
      <Html className="bg-[#f5f1eb] font-sans">
        <Head />
        <Preview>{preview}</Preview>
        <Body className="mx-auto my-0 w-full bg-[#f5f1eb] py-8">
          <Container className="mx-auto w-full max-w-2xl overflow-hidden rounded-[28px] bg-white">
            <Section className="bg-[#171717] px-8 py-7 text-white">
              <Row>
                <Column align="left">
                  <BrandWordmark />
                </Column>
                <Column align="right">
                  <Text className="m-0 text-[12px] uppercase tracking-[0.24em] text-[#d6c4aa]">{label}</Text>
                </Column>
              </Row>
              <Heading className="m-0 mt-8 text-[34px] font-semibold leading-[1.15] text-white">{heading}</Heading>
              <Text className="m-0 mt-4 text-[16px] leading-[28px] text-[#d4d4d8]">{intro}</Text>
              <Row className="mt-7">
                <Column>
                  <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#a1a1aa]">Order number</Text>
                  <Text className="m-0 mt-2 text-[18px] font-semibold text-white">#{orderNumber(order)}</Text>
                </Column>
                {date ? (
                  <Column>
                    <Text className="m-0 text-[11px] uppercase tracking-[0.18em] text-[#a1a1aa]">{dateLabel}</Text>
                    <Text className="m-0 mt-2 text-[18px] font-semibold text-white">{formatDate(date)}</Text>
                  </Column>
                ) : null}
              </Row>
            </Section>

            <Container className="px-8 py-8">
              {children}

              <Section className="mt-8 text-center">
                <Button
                  className="rounded-[999px] bg-[#171717] px-6 py-4 text-[14px] font-semibold text-white no-underline"
                  href={orderUrl}
                >
                  View your order
                </Button>
              </Section>

              <Section className="mt-8 rounded-[22px] bg-[#171717] px-6 py-6 text-white">
                <Heading className="m-0 text-[22px] font-semibold text-white">Questions?</Heading>
                <Text className="m-0 mt-3 text-[15px] leading-[26px] text-[#d4d4d8]">
                  Reply to this email or contact us directly and we will help.
                </Text>
                <Text className="m-0 mt-5 text-[14px] leading-[24px] text-white">{supportEmail}</Text>
              </Section>

              <Section className="mt-8 border-t border-[#ece7de] pt-6">
                <Text className="m-0 text-[12px] leading-[20px] text-[#a1a1aa]">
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

type ReturnItemsProps = {
  title: string
  items: ReturnEmailItem[]
  // Line under the item title (describeRequestedItem or describeReceivedItem).
  describe: (item: ReturnEmailItem) => string
}

export function ReturnItems({ title, items, describe }: ReturnItemsProps) {
  return (
    <Section className="rounded-[22px] border border-[#ece7de] bg-[#faf8f4] px-6 py-6">
      <Heading className="m-0 text-[24px] font-semibold text-[#171717]">{title}</Heading>
      {items.map((item) => (
        <Section key={item.id} className="border-b border-[#e7e1d7] py-5 last:border-b-0">
          <Row>
            <Column className="w-[108px] align-top">
              <Img
                src={item.thumbnail || `${storeUrl}/images/hero-main.jpg`}
                alt={item.title}
                width="96"
                height="96"
                className="rounded-[18px] object-cover"
              />
            </Column>
            <Column className="pl-4 align-top">
              <Text className="m-0 text-[17px] font-semibold leading-[24px] text-[#171717]">{item.title}</Text>
              {item.variant_title ? (
                <Text className="m-0 mt-1 text-[14px] leading-[22px] text-[#71717a]">{item.variant_title}</Text>
              ) : null}
              <Text className="m-0 mt-1 text-[14px] leading-[22px] text-[#52525b]">{describe(item)}</Text>
              {item.note ? (
                <Text className="m-0 mt-1 text-[14px] italic leading-[22px] text-[#71717a]">"{item.note}"</Text>
              ) : null}
            </Column>
          </Row>
        </Section>
      ))}
    </Section>
  )
}

export const mockReturnEmail: ReturnEmailProps = {
  order: { id: "order_01JTEST", display_id: 1042, currency_code: "eur" },
  customer_name: "Ada",
  refunded_total: 0,
  return: {
    display_id: 1,
    requested_at: "2026-12-01T10:00:00.000Z",
    received_at: "2026-12-06T14:30:00.000Z",
    label_url: "https://medusa-commerce.de/static/return-label.pdf",
    ship_by: "2026-12-15T10:00:00.000Z",
    decline_reason: "The item was used and can't be resold.",
    items: [
      {
        id: "retitem_1",
        title: "Medusa T-Shirt",
        variant_title: "M / Black",
        thumbnail: null,
        quantity: 2,
        received_quantity: 2,
        damaged_quantity: 0,
        reason: "Wrong size or fit",
        note: "Runs a bit small.",
      },
    ],
  },
}
