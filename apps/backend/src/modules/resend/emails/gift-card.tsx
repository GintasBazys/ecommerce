import { Text } from "react-email"
import { formatDate, formatPrice, getEmailLinks } from "../../../lib/email"
import { STORE_NAME } from "../../../lib/shop"
import type { EmailGiftCard, GiftCardEmailProps } from "../../../lib/email-props"
import { emailText } from "../../../lib/email-text"
import { EmailLayout, Panel, Paragraph, PrimaryButton } from "../email-layout"
import { previewGiftCard } from "../preview-data"
import type { ShopLocale } from "../../../lib/locales"

// Sent by src/subscribers/gift-cards-purchased.ts once the loyalty plugin has created the gift cards of
// an order: one card per unit bought, delivered to the buyer's email ("Email delivery" at checkout).
const value = (card: EmailGiftCard, locale: ShopLocale | undefined) => formatPrice(card.value, card.currency_code, locale)

export const subject = ({ gift_cards, locale }: GiftCardEmailProps) => {
  const t = emailText(locale).giftCard
  return gift_cards.length === 1 ? t.subjectOne(value(gift_cards[0], locale), STORE_NAME) : t.subjectMany(gift_cards.length, STORE_NAME)
}

export default function GiftCardEmail({ order, customer_name, gift_cards, locale }: GiftCardEmailProps) {
  const { giftCard: t, layout } = emailText(locale)
  const single = gift_cards.length === 1

  return (
    <EmailLayout
      locale={locale}
      preview={single ? t.previewOne(value(gift_cards[0], locale)) : t.previewMany(gift_cards.length)}
      label={t.label}
      heading={single ? t.headingOne(customer_name) : t.headingMany(customer_name)}
      intro={t.intro}
      order={order}
    >
      {gift_cards.map((card) => {
        const expires = formatDate(card.expires_at, locale)
        return (
          <Panel key={card.code} tinted>
            <Text className="m-0 text-[13px] leading-[20px] text-muted">{t.card(value(card, locale))}</Text>
            <Text className="m-0 mt-1 text-[20px] font-bold leading-[28px] tracking-[1px] text-ink">{card.code}</Text>
            <Text className="m-0 mt-1 text-[13px] leading-[20px] text-subtle">{expires ? t.validUntil(expires) : t.neverExpires}</Text>
          </Panel>
        )
      })}
      <Paragraph>{t.balance}</Paragraph>
      <PrimaryButton href={getEmailLinks(locale).shop}>{layout.startShopping}</PrimaryButton>
    </EmailLayout>
  )
}

GiftCardEmail.PreviewProps = previewGiftCard
