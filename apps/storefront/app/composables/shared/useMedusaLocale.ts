import { pageLanguage } from "~/utils/pageLanguage"

// The shopper's language as a Medusa locale code ("lt-LT"). Send it as `locale` on API requests whose answer
// holds product, category, cart, blog or homepage text or handles, next to the region; the server passes it on
// to Medusa (getRequestLocale in server/utils/medusa-proxy.ts). The language changes only with a full page load
// (LanguageSwitcher), so data fetched earlier on a page is never left in another language.
export function useMedusaLocale(): string {
    return pageLanguage()
}
