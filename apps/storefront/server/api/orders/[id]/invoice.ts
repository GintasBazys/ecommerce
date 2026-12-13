import { assertMedusaResponse, fetchMedusaResponse } from "#server/utils/medusa-proxy"
import { fetchAuthorizedStoreOrder } from "#server/utils/orders"

export default defineEventHandler(async (event) => {
    const { id } = await fetchAuthorizedStoreOrder(event, event.context.params?.id)

    const response = await fetchMedusaResponse(event, `/store/orders/${encodeURIComponent(id)}/invoices`, {
        method: "GET",
        headers: {
            accept: "application/pdf"
        }
    })

    await assertMedusaResponse(response, "We couldn't download this invoice. Please try again.")

    const buffer = Buffer.from(await response.arrayBuffer())
    const contentDisposition = response.headers.get("content-disposition") || `attachment; filename="invoice-${id}.pdf"`

    setHeader(event, "Content-Type", response.headers.get("content-type") || "application/pdf")
    setHeader(event, "Content-Disposition", contentDisposition)
    setHeader(event, "Content-Length", buffer.length)

    return buffer
})
