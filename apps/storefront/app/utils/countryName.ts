import { pageLanguage } from "~/utils/pageLanguage"

const displayNames = new Map<string, Intl.DisplayNames>()

// A country's name in the page's language ("Vokietija" on /lt, "Germany" on /), from its ISO 3166 code.
// Medusa's own country names are English only and its Translation Module can't translate them, while every
// browser and Node ship the names for all languages. Falls back to `fallback`, then the upper-case code.
export function countryName(iso2: string | null | undefined, fallback?: string | null): string {
    const code = iso2?.trim().toUpperCase()

    if (!code) {
        return fallback ?? ""
    }

    const language = pageLanguage()
    let names = displayNames.get(language)

    if (!names) {
        names = new Intl.DisplayNames([language], { type: "region", fallback: "none" })
        displayNames.set(language, names)
    }

    try {
        const name = names.of(code)
        return name && name !== code ? name : fallback || code
    } catch {
        return fallback || code
    }
}
