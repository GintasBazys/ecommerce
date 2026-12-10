import type { ReactElement } from "react"
import { render } from "@react-email/render"
import { type Template, Templates } from "../../lib/email"
import { getEmailSubject } from "../../lib/email-subjects"
import { backInStockEmail } from "./emails/back-in-stock"
import { customerWelcomeEmail } from "./emails/customer-welcome"
import { orderCanceledEmail } from "./emails/order-canceled"
import { orderDeliveredEmail } from "./emails/order-delivered"
import { orderFulfilledEmail } from "./emails/order-fulfilled"
import { orderPlacedEmail } from "./emails/order-placed"
import { orderRefundedEmail } from "./emails/order-refunded"
import { orderShippedEmail } from "./emails/order-shipped"
import { passwordResetEmail } from "./emails/password-reset"
import { returnDeclinedEmail } from "./emails/return-declined"
import { returnLabelEmail } from "./emails/return-label"
import { returnReceivedEmail } from "./emails/return-received"
import { returnRequestedEmail } from "./emails/return-requested"

// Every template id maps to its React Email component. The notification's `data` is the component's
// props, built by the sender (see the types each email takes).
const templates: { [key in Template]: (data: never) => ReactElement } = {
  [Templates.ORDER_PLACED]: orderPlacedEmail,
  [Templates.ORDER_FULFILLED]: orderFulfilledEmail,
  [Templates.ORDER_SHIPPED]: orderShippedEmail,
  [Templates.ORDER_DELIVERED]: orderDeliveredEmail,
  [Templates.ORDER_CANCELED]: orderCanceledEmail,
  [Templates.PASSWORD_RESET]: passwordResetEmail,
  [Templates.BACK_IN_STOCK]: backInStockEmail,
  [Templates.CUSTOMER_WELCOME]: customerWelcomeEmail,
  [Templates.RETURN_REQUESTED]: returnRequestedEmail,
  [Templates.RETURN_RECEIVED]: returnReceivedEmail,
  [Templates.RETURN_LABEL]: returnLabelEmail,
  [Templates.RETURN_DECLINED]: returnDeclinedEmail,
  [Templates.ORDER_REFUNDED]: orderRefundedEmail,
}

// Keep headings in their own case in the plain-text version (html-to-text upper-cases them).
const htmlToTextOptions = {
  selectors: ["h1", "h2", "h3"].map((selector) => ({ selector, options: { uppercase: false } })),
}

export type RenderedEmail = { subject: string; html: string; text: string }

// The subject, HTML and plain-text version of an email.
export async function renderEmail(template: Template, data: unknown): Promise<RenderedEmail> {
  const element = templates[template](data as never)
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true, htmlToTextOptions })])
  return { subject: getEmailSubject(template, data), html, text }
}
