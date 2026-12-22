import type { CustomerDTO, OrderDTO } from "@medusajs/types"
import type { H3Event } from "h3"

import { customerError } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { hasOrderAccess } from "#server/utils/order-access"
import { isMedusaId } from "#server/utils/request"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

export const ORDER_NOT_FOUND_MESSAGE = "api.orders.notFound"
const ORDER_ACCESS_DENIED_MESSAGE = "api.orders.accessDenied"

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
export function emailMatchesOrder(order: Pick<OrderDTO, "email">, email: string | null | undefined): boolean {
    const orderEmail = order.email?.trim().toLowerCase()
    return Boolean(orderEmail && email?.trim().toLowerCase() === orderEmail)
}

type OwnedOrderFields = Pick<OrderDTO, "id" | "customer_id">

// Medusa leaves customer_id out of a store order unless it is asked for, and without it nobody owns the order.
const OWNER_FIELD = "+customer_id"

// Never by email: Medusa does not verify emails at registration, so anyone could register with a guest's
// email. A guest's order therefore stays outside an account created later with the same email.
function customerOwnsOrder(customer: CustomerDTO | null, order: OwnedOrderFields): boolean {
    return Boolean(customer && order.customer_id && customer.id === order.customer_id)
}

// `fields` adds to Medusa's default order fields, e.g. "+cart.id".
export async function fetchStoreOrder<T = OrderDTO>(event: H3Event, id: string, fields?: string): Promise<T> {
    const query = fields ? `?${new URLSearchParams({ fields }).toString()}` : ""
    const response = await fetchMedusaJson<{ order: T }>(event, `/store/orders/${encodeURIComponent(id)}${query}`, {
        method: "GET"
    })

    return response.order
}

// Medusa order ids from a route param (`order_` followed by letters and digits); anything else is rejected.
export function parseOrderIdParam(param: unknown): string {
    if (!isMedusaId(param, "order")) {
        throw customerError(400, ORDER_NOT_FOUND_MESSAGE)
    }

    return param
}

// The order, if this shopper may see it: through the order-access cookie (guests), or as the
// signed-in customer who placed it.
export async function fetchAuthorizedStoreOrder(event: H3Event, idParam: unknown): Promise<OrderDTO> {
    const id = parseOrderIdParam(idParam)
    const [order, hasAccess, customer] = await Promise.all([
        // Gift cards and store credit (loyalty plugin) are credit lines; the order page and invoice list them.
        fetchStoreOrder(event, id, `${OWNER_FIELD},+credit_line_total,*credit_lines`),
        hasOrderAccess(event, id),
        fetchCurrentCustomer(event)
    ])

    if (hasAccess || customerOwnsOrder(customer, order)) {
        return order
    }

    throw customerError(403, ORDER_ACCESS_DENIED_MESSAGE)
}

// The order, only for the signed-in customer who placed it. Unlike fetchAuthorizedStoreOrder, the guest
// order-access cookie is not enough: returns are requested from the account (see /returns).
export async function fetchCustomerOwnedStoreOrder<T extends OwnedOrderFields = OrderDTO>(event: H3Event, idParam: unknown, fields?: string): Promise<T> {
    const id = parseOrderIdParam(idParam)
    const customer = await fetchCurrentCustomer(event)

    if (!customer) {
        throw customerError(401, API_ERROR_MESSAGES.signInRequired)
    }

    const order = await fetchStoreOrder<T>(event, id, fields ? `${OWNER_FIELD},${fields}` : OWNER_FIELD)

    if (!customerOwnsOrder(customer, order)) {
        throw customerError(403, ORDER_ACCESS_DENIED_MESSAGE)
    }

    return order
}
