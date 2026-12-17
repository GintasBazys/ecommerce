// A record's URL handle in each language, keyed by Medusa locale code ("en-US", "lt-LT"), as Medusa's
// GET /store/localized-handles returns it. "en-US" is always present: it is the record's own handle, used in
// every language without one of its own.
export type LocalizedHandles = Record<string, string>

export const BASE_HANDLE_LOCALE = "en-US"

export type LocalizedHandleEntityType = "product" | "product_category" | "blog_post" | "blog_category"

// The handle a page in `language` (a Medusa locale code) should use.
export function handleForLanguage(handles: LocalizedHandles, language: string | undefined): string | undefined {
    return (language ? handles[language] : undefined) ?? handles[BASE_HANDLE_LOCALE]
}
