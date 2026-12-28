import { createContext, type ReactNode, useContext } from "react"
import {
  Body,
  Button,
  Column,
  Container,
  Head,
  Heading,
  Hr,
  Html,
  Img,
  Link,
  pixelBasedPreset,
  Preview,
  Row,
  Section,
  Tailwind,
  Text,
} from "react-email"
import { BrandWordmark } from "./brand-wordmark"
import { formatDate, formatPrice, getEmailLinks, getSupportEmail, orderNumber } from "../../lib/email"
import { STORE_NAME } from "../../lib/shop"
import type { EmailOrder, EmailTotals, PricedEmailItem, ReturnEmailItem } from "../../lib/email-props"
import { emailText } from "../../lib/email-text"
import type { ShopLocale } from "../../lib/locales"

// The layout and pieces every email in emails/ is built from. Kept outside emails/ so the React Email
// preview doesn't list it as an email.
//
// Built for every mail client: one 600px column of tables (React Email's Section/Row/Column), inline
// styles (Tailwind is inlined at render), no web fonts, SVG or background images, and nothing that
// breaks when Outlook drops border-radius. Colours are the storefront's tokens
// (apps/storefront/app/assets/css/tailwind.css) as hex: near-black slate for text and buttons, gold
// (accent-900) for links and labels, thin slate dividers; all text meets 4.5:1 contrast on white.

const colors = {
  ink: "#020617", // ink-primary, slate-950
  muted: "#475569", // ink-muted, slate-600
  subtle: "#64748b", // ink-subtle, slate-500
  line: "#e2e8f0", // slate-200
  page: "#f1f5f9", // slate-100
  soft: "#f8fafc", // surface-soft, slate-50
  brand: "#020617", // brand, slate-950
  accent: "#78350f", // accent-900, amber-900
  success: "#047857", // success-700, emerald-700
}

const tailwindConfig = {
  presets: [pixelBasedPreset],
  theme: {
    extend: {
      colors,
      fontFamily: { sans: ["Archivo", "Helvetica Neue", "Helvetica", "Arial", "sans-serif"] },
    },
  },
}

// The email's language, set by EmailLayout for the pieces below it.
const EmailLocaleContext = createContext<ShopLocale>("en")

// The language of the email being rendered, and its words, links and formatting, for the pieces below.
function useEmailLocale() {
  const locale = useContext(EmailLocaleContext)
  return {
    locale,
    text: emailText(locale),
    links: getEmailLinks(locale),
    price: (amount: number, currencyCode: string) => formatPrice(amount, currencyCode, locale),
    date: (iso: string | null | undefined) => formatDate(iso, locale),
  }
}

type EmailLayoutProps = {
  // The language the email is written in; English when left out.
  locale?: ShopLocale
  // Inbox preview line.
  preview: string
  // Short status above the heading, e.g. "Order shipped".
  label: string
  heading: string
  intro?: ReactNode
  // The order the email is about, and its key date ("Shipped December 3, 2026"), on one line under the
  // intro. The date is left out when unknown.
  order?: EmailOrder
  date?: { label: string; iso: string | null }
  children: ReactNode
}

export function EmailLayout({ locale = "en", ...props }: EmailLayoutProps) {
  return (
    <EmailLocaleContext.Provider value={locale}>
      <LayoutBody {...props} />
    </EmailLocaleContext.Provider>
  )
}

function LayoutBody({ preview, label, heading, intro, order, date, children }: Omit<EmailLayoutProps, "locale">) {
  const { locale, text, links, date: formatEmailDate } = useEmailLocale()
  const supportEmail = getSupportEmail()
  const dateValue = formatEmailDate(date?.iso)
  const facts = [
    ...(order ? [{ label: text.layout.order, value: `#${orderNumber(order)}` }] : []),
    ...(date && dateValue ? [{ label: date.label, value: dateValue }] : []),
  ]
  const footerLinks = [
    { label: text.layout.links.shop, href: links.shop },
    { label: text.layout.links.account, href: links.account },
    { label: text.layout.links.orderStatus, href: links.orderStatusSearch },
    { label: text.layout.links.delivery, href: links.shipping },
    { label: text.layout.links.returns, href: links.returns },
    { label: text.layout.links.privacy, href: links.privacy },
  ]

  return (
    <Html lang={locale}>
      <Tailwind config={tailwindConfig}>
        <Head>
          <meta name="color-scheme" content="light" />
          <meta name="supported-color-schemes" content="light" />
        </Head>
        <Body className="m-0 bg-page px-0 py-4 font-sans">
          <Preview>{preview}</Preview>
          <Container className="mx-auto w-full max-w-[600px] bg-white">
            <Section className="border-0 border-b border-solid border-line px-6 py-4">
              <Link href={links.shop} className="no-underline">
                <BrandWordmark />
              </Link>
            </Section>

            <Section className="px-6 pt-6">
              <Text className="m-0 text-[12px] font-bold uppercase leading-[16px] tracking-[1px] text-accent">{label}</Text>
              <Heading as="h1" className="m-0 mt-2 text-[22px] font-bold leading-[28px] text-ink">
                {heading}
              </Heading>
              {intro ? <Text className="m-0 mt-2 text-[15px] leading-[22px] text-muted">{intro}</Text> : null}
              {facts.length ? (
                <Text className="m-0 mt-3 text-[14px] leading-[20px] text-muted">
                  {facts.map((fact, index) => (
                    <span key={fact.label}>
                      {index ? " · " : ""}
                      {fact.label} <strong className="text-ink">{fact.value}</strong>
                    </span>
                  ))}
                </Text>
              ) : null}
            </Section>

            <Section className="px-6 pb-6">{children}</Section>

            <Section className="bg-soft px-6 py-5">
              <Text className="m-0 text-[14px] leading-[20px] text-ink">
                <strong>{text.layout.questions}</strong> {text.layout.replyToThisEmail}
                {supportEmail ? (
                  <>
                    {text.layout.orWriteTo}
                    <Link href={`mailto:${supportEmail}`} className="text-accent underline">
                      {supportEmail}
                    </Link>
                  </>
                ) : null}
                {". "}
                <Link href={links.contact} className="text-accent underline">
                  {text.layout.contactUs}
                </Link>
              </Text>
              <Text className="m-0 mt-3 text-[13px] leading-[20px] text-muted">
                {footerLinks.map((link, index) => (
                  <span key={link.href}>
                    {index ? " · " : ""}
                    <Link href={link.href} className="text-muted underline">
                      {link.label}
                    </Link>
                  </span>
                ))}
              </Text>
              <Text className="m-0 mt-3 text-[12px] leading-[18px] text-subtle">
                {text.layout.serviceEmail(STORE_NAME, new Date().getFullYear())}
              </Text>
            </Section>
          </Container>
        </Body>
      </Tailwind>
    </Html>
  )
}

// A block of the email, separated from the one above by space and, with a title, a small heading.
// `tinted` puts it on a light background for the one thing the reader needs (tracking, a link).
export function Panel({ title, tinted = false, children }: { title?: string; tinted?: boolean; children: ReactNode }) {
  return (
    <Section className={tinted ? "mt-5 rounded-[8px] bg-soft px-4 py-4" : "mt-6"}>
      {title ? (
        <Heading as="h2" className="m-0 mb-1 text-[16px] font-bold leading-[22px] text-ink">
          {title}
        </Heading>
      ) : null}
      {children}
    </Section>
  )
}

export function Paragraph({ children }: { children: ReactNode }) {
  return <Text className="m-0 mt-2 text-[14px] leading-[22px] text-muted">{children}</Text>
}

// The email's main action. Button pads the link for Outlook as well; 44px tall like the storefront's.
export function PrimaryButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Section className="mt-6">
      <Button href={href} className="rounded-[8px] bg-brand px-5 py-3 text-[15px] font-bold leading-[20px] text-white no-underline">
        {children}
      </Button>
    </Section>
  )
}

// A link written out, for when the button doesn't open (password reset, back in stock, return label).
export function FallbackLink({ href }: { href: string }) {
  const { text } = useEmailLocale()
  return (
    <Text className="m-0 mt-3 text-[13px] leading-[20px] text-subtle">
      {text.layout.fallbackLink}{" "}
      <Link href={href} className="break-all text-accent underline">
        {href}
      </Link>
    </Text>
  )
}

export type OrderStep = "placed" | "packed" | "shipped" | "delivered"

const orderSteps: OrderStep[] = ["placed", "packed", "shipped", "delivered"]

// Where the order is: placed → packed → shipped → delivered, as a bar under each step.
export function OrderProgress({ current }: { current: OrderStep }) {
  const { text } = useEmailLocale()
  const reached = orderSteps.indexOf(current)
  return (
    <Section className="mt-5" aria-label={text.layout.progress(text.layout.steps[current])}>
      <Row>
        {orderSteps.map((entry, index) => (
          <Column key={entry} className="w-1/4 pr-1 align-top">
            <div
              style={{
                height: 4,
                lineHeight: "4px",
                fontSize: 1,
                backgroundColor: index <= reached ? colors.brand : colors.line,
              }}
            >
              &nbsp;
            </div>
            <Text
              className={`m-0 mt-1 text-[12px] leading-[16px] ${index === reached ? "font-bold text-ink" : index < reached ? "text-muted" : "text-subtle"}`}
            >
              {text.layout.steps[entry]}
            </Text>
          </Column>
        ))}
      </Row>
    </Section>
  )
}

export type ItemRow = {
  id: string
  title: string
  variant_title?: string | null
  thumbnail?: string | null
  quantity: number
  // The line under the title; "Qty 2" (in the email's language) unless given (e.g. "Qty 1 • Wrong size").
  detail?: string
  // Formatted price, if the email shows one.
  price?: string | null
  note?: string | null
  // A link under the item, e.g. "Write a review".
  action?: { label: string; href: string } | null
}

export function ItemList({ title, items }: { title: string; items: ItemRow[] }) {
  const { text } = useEmailLocale()
  return (
    <Panel title={title}>
      {items.map((item, index) => (
        <Section key={item.id}>
          {index ? <Hr className="m-0 border-line" /> : null}
          <Row className="py-3">
            <Column className="w-[64px] align-top">
              {item.thumbnail ? (
                <Img src={item.thumbnail} alt={item.title} width="56" height="56" className="block rounded-[6px] border border-solid border-line" />
              ) : (
                <div style={{ width: 56, height: 56, borderRadius: 6, backgroundColor: colors.soft, border: `1px solid ${colors.line}` }} />
              )}
            </Column>
            <Column className="align-top">
              <Text className="m-0 text-[14px] font-bold leading-[20px] text-ink">{item.title}</Text>
              <Text className="m-0 text-[13px] leading-[20px] text-muted">
                {[item.variant_title, item.detail ?? text.layout.qty(item.quantity)].filter(Boolean).join(" · ")}
              </Text>
              {item.note ? <Text className="m-0 text-[13px] italic leading-[20px] text-muted">“{item.note}”</Text> : null}
              {item.action ? (
                <Text className="m-0 text-[13px] leading-[20px]">
                  <Link href={item.action.href} className="font-bold text-accent underline">
                    {item.action.label}
                  </Link>
                </Text>
              ) : null}
            </Column>
            {item.price ? (
              <Column className="w-[88px] text-right align-top">
                <Text className="m-0 text-[14px] font-bold leading-[20px] text-ink">{item.price}</Text>
              </Column>
            ) : null}
          </Row>
        </Section>
      ))}
    </Panel>
  )
}

export type TotalRow = { label: string; value: string; strong?: boolean }

export function Totals({ title, rows }: { title?: string; rows: TotalRow[] }) {
  return (
    <Panel title={title}>
      {title ? null : <Hr className="m-0 border-line" />}
      {rows.map((row) => (
        <Row key={row.label} className={row.strong ? "mt-1" : ""}>
          <Column>
            <Text className={`m-0 text-[14px] leading-[24px] ${row.strong ? "font-bold text-ink" : "text-muted"}`}>{row.label}</Text>
          </Column>
          <Column className="text-right">
            <Text className={`m-0 text-[14px] leading-[24px] text-ink ${row.strong ? "text-[16px] font-bold" : ""}`}>{row.value}</Text>
          </Column>
        </Row>
      ))}
    </Panel>
  )
}

// Subtotal, shipping, discount, tax, gift cards, store credit and total of an order, in `locale`.
export function orderTotalRows(totals: EmailTotals, currencyCode: string, locale: ShopLocale = "en"): TotalRow[] {
  const price = (amount: number) => formatPrice(amount, currencyCode, locale)
  const labels = emailText(locale).layout.totals
  return [
    { label: labels.subtotal, value: price(totals.subtotal) },
    { label: labels.shipping, value: totals.shipping > 0 ? price(totals.shipping) : labels.free },
    ...(totals.discount > 0 ? [{ label: labels.discount, value: `−${price(totals.discount)}` }] : []),
    ...(totals.tax > 0 ? [{ label: labels.tax, value: price(totals.tax) }] : []),
    ...(totals.gift_cards > 0 ? [{ label: labels.giftCards, value: `−${price(totals.gift_cards)}` }] : []),
    ...(totals.store_credit > 0 ? [{ label: labels.storeCredit, value: `−${price(totals.store_credit)}` }] : []),
    { label: labels.total, value: price(totals.total), strong: true },
  ]
}

export type DetailColumn = { title: string; lines: string[] }

// Up to two short blocks side by side, e.g. shipping address and shipping method. Empty ones are left
// out; on narrow screens the columns stay side by side, so keep them short.
export function Details({ columns }: { columns: DetailColumn[] }) {
  const filled = columns.filter((column) => column.lines.length)
  if (!filled.length) {
    return null
  }
  return (
    <Section className="mt-6">
      <Row>
        {filled.map((column) => (
          <Column key={column.title} className={`${filled.length > 1 ? "w-1/2" : ""} pr-3 align-top`}>
            <Text className="m-0 text-[12px] font-bold uppercase leading-[16px] tracking-[1px] text-subtle">{column.title}</Text>
            {column.lines.map((line, index) => (
              <Text key={`${index}-${line}`} className="m-0 mt-1 text-[14px] leading-[20px] text-ink">
                {line}
              </Text>
            ))}
          </Column>
        ))}
      </Row>
    </Section>
  )
}

type PricedItemsProps = {
  title: string
  items: PricedEmailItem[]
  totals: EmailTotals
  currencyCode: string
  // Paid back since, listed below the total (cancelled).
  refunded?: number
}

// An order's priced items and its totals (order placed, cancelled).
export function PricedItems({ title, items, totals, currencyCode, refunded = 0 }: PricedItemsProps) {
  const { locale, price } = useEmailLocale()
  const rows = orderTotalRows(totals, currencyCode, locale)
  if (refunded > 0) {
    rows.push({ label: emailText(locale).layout.totals.refunded, value: `−${price(refunded, currencyCode)}` })
  }
  return (
    <>
      <ItemList title={title} items={items.map((item) => ({ ...item, price: price(item.total, currencyCode) }))} />
      <Totals rows={rows} />
    </>
  )
}

// The items of a return, each with its quantity and reason ("Qty 1 • Wrong size or fit"), or, once
// received, what arrived ("Received 2 of 2 • 1 arrived damaged").
export function ReturnItemList({ title, items, received = false }: { title: string; items: ReturnEmailItem[]; received?: boolean }) {
  const { text } = useEmailLocale()
  const detail = (item: ReturnEmailItem) =>
    received
      ? [text.layout.receivedOf(item.received_quantity, item.quantity), item.damaged_quantity > 0 ? text.layout.arrivedDamaged(item.damaged_quantity) : null]
      : [text.layout.qty(item.quantity), item.reason]
  return <ItemList title={title} items={items.map((item) => ({ ...item, detail: detail(item).filter(Boolean).join(" • ") }))} />
}

// Where the order goes and how (order placed, packed).
export function ShippingDetails({ address, method }: { address: string[]; method: string | null }) {
  const { text } = useEmailLocale()
  return (
    <Details
      columns={[
        { title: text.layout.shippingTo, lines: address },
        { title: text.layout.delivery, lines: method ? [method] : [] },
      ]}
    />
  )
}

// Delivery time and returns window, in the storefront's words, with links to the full pages.
export function ServiceNotes() {
  const { text, links } = useEmailLocale()
  return (
    <Text className="m-0 mt-5 text-[13px] leading-[20px] text-muted">
      <Link href={links.shipping} className="text-muted underline">
        {text.layout.deliveryText}
      </Link>
      {" · "}
      <Link href={links.returns} className="text-muted underline">
        {text.layout.returnsText}
      </Link>
    </Text>
  )
}
