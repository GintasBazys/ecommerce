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
