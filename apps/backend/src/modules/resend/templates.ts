import { createElement, type ReactElement } from "react"
import { render } from "@react-email/render"
import { type Template, Templates } from "../../lib/email"
import * as backInStock from "./emails/back-in-stock"
import * as customerWelcome from "./emails/customer-welcome"
import * as orderCanceled from "./emails/order-canceled"
import * as orderDelivered from "./emails/order-delivered"
import * as orderFulfilled from "./emails/order-fulfilled"
import * as orderPlaced from "./emails/order-placed"
import * as orderRefunded from "./emails/order-refunded"
import * as orderShipped from "./emails/order-shipped"
import * as passwordReset from "./emails/password-reset"
import * as returnDeclined from "./emails/return-declined"
import * as returnLabel from "./emails/return-label"
import * as returnReceived from "./emails/return-received"
import * as returnRequested from "./emails/return-requested"

// An email module in emails/: the component as its default export (with React Email's PreviewProps,
// the sample data the preview and tests render) and its subject line, all for the same props.
export type EmailModule<Props> = {
  default: ((props: Props) => ReactElement) & { PreviewProps: Props }
  subject: (props: Props) => string
}

// Checks that a module's component, preview props and subject agree on one props type.
const email = <Props>(module: EmailModule<Props>) => module

export const emails = {
  [Templates.ORDER_PLACED]: email(orderPlaced),
  [Templates.ORDER_FULFILLED]: email(orderFulfilled),
  [Templates.ORDER_SHIPPED]: email(orderShipped),
  [Templates.ORDER_DELIVERED]: email(orderDelivered),
  [Templates.ORDER_CANCELED]: email(orderCanceled),
  [Templates.PASSWORD_RESET]: email(passwordReset),
  [Templates.BACK_IN_STOCK]: email(backInStock),
  [Templates.CUSTOMER_WELCOME]: email(customerWelcome),
  [Templates.RETURN_REQUESTED]: email(returnRequested),
  [Templates.RETURN_RECEIVED]: email(returnReceived),
  [Templates.RETURN_LABEL]: email(returnLabel),
  [Templates.RETURN_DECLINED]: email(returnDeclined),
  [Templates.ORDER_REFUNDED]: email(orderRefunded),
} satisfies Record<Template, unknown>

// The props of a template's email, which its sender builds (see src/lib/email-query.ts EmailMessage).
export type TemplateProps<T extends Template> = (typeof emails)[T]["default"]["PreviewProps"]

export const isTemplate = (value: string): value is Template => Object.prototype.hasOwnProperty.call(emails, value)

// Keep headings in their own case in the plain-text version (html-to-text upper-cases them).
const htmlToTextOptions = {
  selectors: ["h1", "h2", "h3"].map((selector) => ({ selector, options: { uppercase: false } })),
}

export type RenderedEmail = { subject: string; html: string; text: string }

// The subject, HTML and plain-text version of an email. `data` is the notification's data, which the
// sender built with the template's props type (see the src/lib/*-email.ts builders); notifications
// don't carry that type, so it is trusted here.
export async function renderEmail(template: Template, data: unknown): Promise<RenderedEmail> {
  const { default: Component, subject } = emails[template] as unknown as EmailModule<object>
  const props = data as object
  const element = createElement(Component, props)
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true, htmlToTextOptions })])
  return { subject: subject(props), html, text }
}
