// Links to one order: its page in the signed-in account and its public tracking page.
export function getAccountOrderPath(orderId: string): string {
    return `/account/orders/${encodeURIComponent(orderId)}`
}

export function getOrderStatusPath(orderId: string): string {
    return `/order-status/${encodeURIComponent(orderId)}`
}

export function getOrderInvoicePath(orderId: string): string {
    return `/api/orders/${encodeURIComponent(orderId)}/invoice`
}
