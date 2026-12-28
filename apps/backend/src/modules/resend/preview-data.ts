import type {
  BackInStockEmailProps,
  CustomerWelcomeEmailProps,
  FulfillmentEmailProps,
  GiftCardEmailProps,
  OrderCanceledEmailProps,
  OrderPlacedEmailProps,
  PasswordResetEmailProps,
  RefundEmailProps,
  ReturnEmailProps,
} from "../../lib/email-props"

// Sample data for the React Email preview (`pnpm --filter @ecommerce/backend dev:email`) and the
// template render tests. Kept outside emails/ so the preview doesn't list it as an email.

const previewUrl = "https://shop.example.com"

const order = { id: "order_01JTEST", display_id: 1042, currency_code: "eur", created_at: "2026-12-01T09:15:00.000Z" }

const shippingAddress = ["Alex Doe", "Gedimino pr. 1", "01103 Vilnius", "LT"]

const shirt = {
  id: "item_1",
  title: "Medusa T-Shirt",
  variant_title: "M / Black",
  thumbnail: null,
  quantity: 2,
  product_handle: "t-shirt",
}

const pants = {
  id: "item_2",
  title: "Linen Pants",
  variant_title: "L",
  thumbnail: null,
  quantity: 1,
  product_handle: "linen-pants",
}

const pricedItems = [
  { ...shirt, total: 50 },
  { ...pants, total: 89 },
]

export const previewOrderPlaced: OrderPlacedEmailProps = {
  order,
  customer_name: "Alex",
  items: pricedItems,
  totals: { subtotal: 139, shipping: 4.99, discount: 10, tax: 0, gift_cards: 0, store_credit: 0, total: 133.99 },
  shipping_address: shippingAddress,
  shipping_method: "Standard delivery",
  invoice_attached: true,
}

export const previewFulfillment: FulfillmentEmailProps = {
  order,
  customer_name: "Alex",
  items: [shirt],
  remaining_quantity: 1,
  shipping_address: shippingAddress,
  shipping_method: "Standard delivery",
  tracking: [{ number: "JJD000390007827", url: "https://tracking.example.com/JJD000390007827" }],
  date: "2026-12-03T14:00:00.000Z",
}

export const previewOrderCanceled: OrderCanceledEmailProps = {
  order,
  customer_name: "Alex",
  items: pricedItems,
  totals: previewOrderPlaced.totals,
  refunded_total: 133.99,
  refund_due: 0,
  returned_credit: 0,
  date: "2026-12-02T08:30:00.000Z",
}

export const previewCustomerWelcome: CustomerWelcomeEmailProps = {
  first_name: "Ada",
}

export const previewPasswordReset: PasswordResetEmailProps = {
  reset_url: `${previewUrl}/reset-password?token=sample-reset-token-123&email=ada%40example.com`,
}

export const previewBackInStock: BackInStockEmailProps = {
  product_title: "Linen Pants",
  variant_title: "L",
  product_url: `${previewUrl}/product/linen-pants?variant=variant_123`,
}

export const previewReturn: ReturnEmailProps = {
  order: { id: order.id, display_id: order.display_id, currency_code: order.currency_code },
  customer_name: "Ada",
  refunded_total: 0,
  return: {
    display_id: 1,
    requested_at: "2026-12-01T10:00:00.000Z",
    received_at: "2026-12-06T14:30:00.000Z",
    label_url: `${previewUrl}/static/return-label.pdf`,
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

export const previewRefund: RefundEmailProps = {
  order: { id: order.id, display_id: order.display_id, currency_code: order.currency_code },
  paid_total: 133.99,
  customer_name: "Ada",
  refund: { amount: 50, created_at: "2026-12-09T17:35:27.000Z", reason: "Return" },
  refunded_total: 50,
}

export const previewGiftCard: GiftCardEmailProps = {
  order: { id: order.id, display_id: order.display_id, currency_code: order.currency_code },
  customer_name: "Ada",
  gift_cards: [
    { code: "GIFT-7KQ2-M9XD-4TPA-HW3C", value: 50, currency_code: "eur", expires_at: null },
    { code: "GIFT-R8NB-2VFE-6YJS-QC5L", value: 25, currency_code: "eur", expires_at: "2027-12-12T00:00:00.000Z" },
  ],
}
