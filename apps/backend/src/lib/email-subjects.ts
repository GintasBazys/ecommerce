import { MedusaError } from "@medusajs/framework/utils"
import { STORE_NAME, type Template, Templates } from "./email"
import { getRefundEmailSubject } from "./refund-email"
import { type EmailOrder, getReturnEmailSubject, orderNumber } from "./return-email"

// The subject line of each email. `data` is the notification's template data; order emails name the
// order number.
export function getEmailSubject(template: Template, data?: unknown): string {
  const payload = (data ?? {}) as { order?: EmailOrder; product_title?: string }
  const order = payload.order ? `#${orderNumber(payload.order)}` : ""
  const yourOrder = order ? `Your order ${order}` : "Your order"

  switch (template) {
    case Templates.ORDER_PLACED:
      return order ? `Order ${order} confirmed` : "Your order is confirmed"
    case Templates.ORDER_FULFILLED:
      return `${yourOrder} is being prepared`
    case Templates.ORDER_SHIPPED:
      return `${yourOrder} has shipped`
    case Templates.ORDER_DELIVERED:
      return `${yourOrder} has been delivered`
    case Templates.ORDER_CANCELED:
      return `${yourOrder} has been cancelled`
    case Templates.PASSWORD_RESET:
      return `Reset your ${STORE_NAME} password`
    case Templates.CUSTOMER_WELCOME:
      return `Welcome to ${STORE_NAME}`
    case Templates.BACK_IN_STOCK:
      return payload.product_title ? `${payload.product_title} is back in stock` : "Your item is back in stock"
    case Templates.RETURN_REQUESTED:
    case Templates.RETURN_RECEIVED:
    case Templates.RETURN_LABEL:
    case Templates.RETURN_DECLINED:
      return getReturnEmailSubject(template, data)
    case Templates.ORDER_REFUNDED:
      return getRefundEmailSubject(data)
    default:
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Unknown email template: ${String(template satisfies never)}`)
  }
}
