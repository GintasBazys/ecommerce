import { randomBytes } from "node:crypto"

import type { H3Event } from "h3"

import { isSecureRequest } from "#server/utils/request"

// Lets a shopper see their own order without an account: the checkout that placed it, or a matching
// email entered on the confirmation page, adds the order to this encrypted, httpOnly session cookie.
// Each order stays accessible for a day, after which the shopper confirms their email again (or signs
// in). Nothing about the order goes in the URL.
export const ORDER_ACCESS_COOKIE = "order_access"
export const ORDER_ACCESS_TTL_SECONDS = 24 * 60 * 60
const MAX_ORDERS = 5

type OrderAccessData = {
    // Order id → when access ends, in milliseconds since the epoch.
    orders?: Record<string, number>
}

// Development only: without NUXT_ORDER_ACCESS_SECRET, a per-process key that resets on restart.
// Production refuses to start without the secret (server/plugins/require-order-access-secret.ts).
const developmentSecret = randomBytes(32).toString("hex")

function useOrderAccessSession(event: H3Event) {
    return useSession<OrderAccessData>(event, {
        name: ORDER_ACCESS_COOKIE,
        password: useRuntimeConfig(event).orderAccessSecret || developmentSecret,
        // Only the cookie may carry the session, never a request header.
        sessionHeader: false,
        cookie: {
            path: "/",
            httpOnly: true,
            sameSite: "lax",
            secure: isSecureRequest(event),
            maxAge: ORDER_ACCESS_TTL_SECONDS
        }
    })
}

function activeOrders(data: OrderAccessData): [string, number][] {
    const now = Date.now()
    return Object.entries(data.orders ?? {}).filter(([, expiresAt]) => expiresAt > now)
}

export async function hasOrderAccess(event: H3Event, orderId: string): Promise<boolean> {
    // Opening a session sets its cookie, so shoppers who were never granted access are not given one.
    if (!getCookie(event, ORDER_ACCESS_COOKIE)) {
        return false
    }

    const session = await useOrderAccessSession(event)
    return (session.data.orders?.[orderId] ?? 0) > Date.now()
}

export async function grantOrderAccess(event: H3Event, orderId: string): Promise<void> {
    const session = await useOrderAccessSession(event)
    // The newest orders win: keep the latest MAX_ORDERS - 1 others, then (re)add this one last.
    const others = activeOrders(session.data)
        .filter(([grantedId]) => grantedId !== orderId)
        .slice(-(MAX_ORDERS - 1))

    await session.update({ orders: { ...Object.fromEntries(others), [orderId]: Date.now() + ORDER_ACCESS_TTL_SECONDS * 1000 } })
}
