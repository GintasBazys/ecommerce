import type { CustomerDTO, OrderDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { hasOrderAccess } from "#server/utils/order-access"

type CustomerResponse = {
    customer?: CustomerDTO | null
}

async function fetchCurrentCustomer(event: H3Event): Promise<CustomerDTO | null> {
    try {
        const response = await fetchMedusaJson<CustomerResponse>(event, "/store/customers/me", {
            method: "GET"
        })

        return response.customer ?? null
    } catch {
        return null
    }
}

// True when `email` is the one the order was placed with, ignoring case and surrounding spaces.
export function emailMatchesOrder(order: OrderDTO, email: string | null | undefined): boolean {
    const orderEmail = order.email?.trim().toLowerCase()
    return Boolean(orderEmail && email?.trim().toLowerCase() === orderEmail)
}

function customerOwnsOrder(customer: CustomerDTO | null, order: OrderDTO): boolean {
    if (!customer) {
        return false
    }

    return Boolean(order.customer_id && customer.id === order.customer_id) || emailMatchesOrder(order, customer.email)
}

export async function fetchStoreOrder(event: H3Event, id: string): Promise<OrderDTO> {
    const response = await fetchMedusaJson<{ order: OrderDTO }>(event, `/store/orders/${encodeURIComponent(id)}`, {
        method: "GET"
    })

    return response.order
}

// Medusa order ids from a route param (`order_` followed by letters and digits); anything else is rejected.
export function parseOrderIdParam(param: unknown): string {
    if (typeof param !== "string" || !/^order_[a-zA-Z0-9]+$/.test(param)) {
        throw createError({ statusCode: 400, statusMessage: "Invalid order ID" })
    }

    return param
}

// The order, if this shopper may see it: through the order-access cookie (guests), or as the
// signed-in customer who placed it.
export async function fetchAuthorizedStoreOrder(event: H3Event, idParam: unknown): Promise<OrderDTO> {
    const id = parseOrderIdParam(idParam)
    const [order, hasAccess, customer] = await Promise.all([
        fetchStoreOrder(event, id),
        hasOrderAccess(event, id),
        fetchCurrentCustomer(event)
    ])

    if (hasAccess || customerOwnsOrder(customer, order)) {
        return order
    }

    throw createError({ statusCode: 403, statusMessage: "Order access denied" })
}
