// A non-negative integer query value (limit, offset), floored; anything else, an empty value included, is the fallback.
export function parsePositiveInteger(value: unknown, fallbackValue: number): number {
    if (value == null || value === "") {
        return fallbackValue
    }

    const parsedValue = Number(value)

    if (!Number.isFinite(parsedValue) || parsedValue < 0) {
        return fallbackValue
    }

    return Math.floor(parsedValue)
}

// A listing page from `limit` and `offset`: whole numbers, the limit capped, the defaults for anything else.
export function parseListingPage(query: Record<string, unknown>, { defaultLimit, maxLimit }: { defaultLimit: number; maxLimit: number }) {
    return {
        limit: Math.min(parsePositiveInteger(query.limit, defaultLimit), maxLimit),
        offset: parsePositiveInteger(query.offset, 0)
    }
}

// A two-letter ISO country code, lowercased, the only shape Medusa accepts for tax pricing; "" for anything else.
export function parseCountryCode(value: unknown): string {
    return typeof value === "string" && /^[a-z]{2}$/i.test(value) ? value.toLowerCase() : ""
}

// Comma-separated or repeated id query values, trimmed, empty entries dropped.
export function parseIds(value: unknown): string[] {
    const values = Array.isArray(value) ? value : typeof value === "string" ? [value] : []
    return values
        .flatMap((item) => String(item).split(","))
        .map((item) => item.trim())
        .filter(Boolean)
}

function parseNumber(value: unknown): number | null {
    if (value == null || value === "") {
        return null
    }

    const parsedValue = Number(value)
    return Number.isFinite(parsedValue) ? parsedValue : null
}

// A non-negative price bound, or null when absent or invalid.
export function parsePriceFilter(value: unknown): number | null {
    const parsedValue = parseNumber(value)
    return parsedValue !== null && parsedValue >= 0 ? parsedValue : null
}
