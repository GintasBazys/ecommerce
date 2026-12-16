// Server islands render in their own request, outside the page's route, so the i18n locale there is the default.
// Pages pass their locale as an island prop; this switches the island's own i18n instance to it, so links
// (<NuxtLinkLocale>) and messages come out in the page's language. Only the island request is affected.
export async function useIslandLocale(code: string): Promise<void> {
    const i18n = useNuxtApp().$i18n
    const locale = i18n.localeCodes.value.find((localeCode) => localeCode === code)

    if (!locale || locale === i18n.locale.value) {
        return
    }

    await i18n.loadLocaleMessages(locale)
    i18n.locale.value = locale
}
