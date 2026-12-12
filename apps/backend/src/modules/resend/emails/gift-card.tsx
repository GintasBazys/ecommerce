import { Text } from "react-email"
import { STORE_NAME, formatDate, formatPrice, getEmailLinks } from "../../../lib/email"
import type { EmailGiftCard, GiftCardEmailProps } from "../../../lib/email-props"
import { EmailLayout, Panel, Paragraph, PrimaryButton } from "../email-layout"
import { previewGiftCard } from "../preview-data"

// Sent by src/subscribers/gift-cards-purchased.ts once the loyalty plugin has created the gift cards of
// an order: one card per unit bought, delivered to the buyer's email ("Email delivery" at checkout).
const value = (card: EmailGiftCard) => formatPrice(card.value, card.currency_code)

export const subject = ({ gift_cards }: GiftCardEmailProps) =>
  gift_cards.length === 1 ? `Your ${value(gift_cards[0])} ${STORE_NAME} gift card` : `Your ${gift_cards.length} ${STORE_NAME} gift cards`

export default function GiftCardEmail({ order, customer_name, gift_cards }: GiftCardEmailProps) {
  const single = gift_cards.length === 1

  return (
    <EmailLayout
      preview={single ? `Your gift card code for ${value(gift_cards[0])} is inside.` : `Your ${gift_cards.length} gift card codes are inside.`}
      label="Gift card"
      heading={single ? `Here's your gift card, ${customer_name}` : `Here are your gift cards, ${customer_name}`}
      intro="Enter the code in your cart to take its value off an order. Forward this email to give it as a gift."
      order={order}
    >
      {gift_cards.map((card) => (
        <Panel key={card.code} tinted>
          <Text className="m-0 text-[13px] leading-[20px] text-muted">{value(card)} gift card</Text>
          <Text className="m-0 mt-1 text-[20px] font-bold leading-[28px] tracking-[1px] text-ink">{card.code}</Text>
          <Text className="m-0 mt-1 text-[13px] leading-[20px] text-subtle">
            {card.expires_at ? `Valid until ${formatDate(card.expires_at)}` : "Never expires"}
          </Text>
        </Panel>
      ))}
      <Paragraph>
        Anything left after an order stays on the card for next time. Keep the code safe: anyone who has it can spend the balance.
      </Paragraph>
      <PrimaryButton href={getEmailLinks().shop}>Start shopping</PrimaryButton>
    </EmailLayout>
  )
}

GiftCardEmail.PreviewProps = previewGiftCard
