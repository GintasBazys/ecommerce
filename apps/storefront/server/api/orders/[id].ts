import { fetchAuthorizedStoreOrder } from "#server/utils/orders"

export default defineEventHandler(async (event) => ({ order: await fetchAuthorizedStoreOrder(event, event.context.params?.id) }))
