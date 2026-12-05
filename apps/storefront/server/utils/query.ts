// A non-negative integer query value (limit, offset), floored; anything else is the fallback.
export function parsePositiveInteger(value: unknown, fallbackValue: number): number {
    const parsedValue = Number(value)

    if (!Number.isFinite(parsedValue) || parsedValue < 0) {
        return fallbackValue
    }

    return Math.floor(parsedValue)
}
