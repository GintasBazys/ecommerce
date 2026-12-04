export function requestRestock(variantId: string, email: string) {
    return $fetch("/api/restock-requests", { method: "POST", body: { variant_id: variantId, email } })
}
