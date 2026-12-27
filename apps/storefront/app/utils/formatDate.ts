import { pageLanguage } from "~/utils/pageLanguage"
import { SHOP_TIME_ZONE } from "~~/shared/time-zone"

type DateInput = string | number | Date | null | undefined

function normalizeDate(value: DateInput): Date | null {
    if (!value) {
        return null
    }

    const date = value instanceof Date ? value : new Date(value)

    return Number.isNaN(date.getTime()) ? null : date
}

export function formatDate(
    value: DateInput,
    options: Intl.DateTimeFormatOptions = {
        year: "numeric",
        month: "short",
        day: "numeric"
    }
): string {
    const date = normalizeDate(value)

    if (!date) {
        return ""
    }

    return new Intl.DateTimeFormat(pageLanguage(), {
        timeZone: SHOP_TIME_ZONE,
        ...options
    }).format(date)
}
