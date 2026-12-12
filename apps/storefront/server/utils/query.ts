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

// Comma-separated or repeated id query values, trimmed, empty entries dropped.
export function parseIds(value: unknown): string[] {
    if (Array.isArray(value)) {
        return value
            .flatMap((item) => String(item).split(","))
            .map((item) => item.trim())
            .filter(Boolean)
    }

    if (typeof value === "string") {
        return value
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
    }

    return []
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
