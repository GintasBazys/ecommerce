import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"

type StoreCreditAccountsResponse = {
    store_credit_accounts?: { balance?: number | string | null; currency_code?: string | null }[]
}

// The signed-in customer's store credit balance in one currency (backend loyalty plugin). Customers have
// one account per currency; no account means no credit.
export default defineEventHandler(async (event) => {
    const { currency_code: currencyCode } = getQuery(event)

    if (typeof currencyCode !== "string" || !/^[a-z]{3}$/i.test(currencyCode)) {
        throw createError({ statusCode: 400, statusMessage: API_ERROR_MESSAGES.invalidRequest })
    }

    const currency = currencyCode.toLowerCase()
    const params = new URLSearchParams({ currency_code: currency, fields: "balance,currency_code", limit: "1" })
    const data = await fetchMedusaJson<StoreCreditAccountsResponse>(
        event,
        `/store/store-credit-accounts?${params.toString()}`,
        { method: "GET" },
        "Could not load your store credit."
    )

    const balance = Number(data.store_credit_accounts?.[0]?.balance ?? 0)
    return { balance: Number.isFinite(balance) && balance > 0 ? balance : 0, currency_code: currency }
})
