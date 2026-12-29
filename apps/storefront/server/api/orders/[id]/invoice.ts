import { assertMedusaResponse, fetchMedusaResponse, SLOW_REQUEST_TIMEOUT_MS } from "#server/utils/medusa-proxy"
import { fetchAuthorizedStoreOrder } from "#server/utils/orders"

export default defineEventHandler(async (event) => {
    const { id } = await fetchAuthorizedStoreOrder(event, event.context.params?.id)

    const response = await fetchMedusaResponse(event, `/store/orders/${encodeURIComponent(id)}/invoices`, {
        method: "GET",
        timeoutMs: SLOW_REQUEST_TIMEOUT_MS,
        headers: {
            accept: "application/pdf"
        }
    })

    await assertMedusaResponse(response)

    const buffer = Buffer.from(await response.arrayBuffer())
    const contentDisposition = response.headers.get("content-disposition") || `attachment; filename="invoice-${id}.pdf"`

    setHeader(event, "Content-Type", response.headers.get("content-type") || "application/pdf")
    setHeader(event, "Content-Disposition", contentDisposition)
    setHeader(event, "Content-Length", buffer.length)

    return buffer
})
