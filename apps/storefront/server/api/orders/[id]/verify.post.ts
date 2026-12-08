import { grantOrderAccess } from "#server/utils/order-access"
import { emailMatchesOrder, fetchStoreOrder, parseOrderIdParam } from "#server/utils/orders"
import { requireTurnstile } from "#server/utils/turnstile"
import { isValidEmail, toTrimmedString } from "~~/shared/validation"

const NOT_MATCHED_MESSAGE = "We couldn't match that email to this order. Use the email you checked out with."

// A guest confirms the email the order was placed with to see its details. The email goes in the
// request body, never the URL, and a match adds the order to the shopper's order-access cookie.
export default defineEventHandler(async (event) => {
    const orderId = parseOrderIdParam(event.context.params?.id)
    const body = await readBody<{ email?: unknown; turnstileToken?: unknown }>(event)
    const email = toTrimmedString(body?.email)

    if (!isValidEmail(email)) {
        throw createError({ statusCode: 400, statusMessage: "Enter a valid email address" })
    }

    await requireTurnstile(event, body?.turnstileToken, "order_access")

    // A missing order and a wrong email answer the same way.
    const order = await fetchStoreOrder(event, orderId).catch(() => null)
    if (!order || !emailMatchesOrder(order, email)) {
        throw createError({ statusCode: 403, statusMessage: NOT_MATCHED_MESSAGE })
    }

    await grantOrderAccess(event, order.id)

    return { success: true }
})
