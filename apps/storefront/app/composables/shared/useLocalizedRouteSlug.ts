import type { MaybeRefOrGetter } from "vue"

import { I18N_ROUTE_PARAMS_STATE_KEY, type I18nRouteParams } from "~/utils/i18nRouteParams"
import { routeParamString } from "~/utils/routeParams"
import { handleForLanguage, type LocalizedHandles } from "~~/shared/localized-handles"

// Keeps a product, category or blog page on its handle in the page's language. Products, categories and blog
// posts can have a handle per language (Medusa's localized-handle module); the page's data names them all.
// - The language switcher and hreflang links (switchLocalePath) get each language's handle.
// - A page opened with another language's handle, such as an English link followed into /lt, moves to the
//   right one with a permanent redirect, so each page has one URL per language.
export function useLocalizedRouteSlug(handles: MaybeRefOrGetter<LocalizedHandles | null | undefined>, param: "id" | "slug") {
    const route = useRoute()
    const { locale, locales } = useI18n()
    const setI18nParams = useSetI18nParams()
    const storedParams = useState<I18nRouteParams | null>(I18N_ROUTE_PARAMS_STATE_KEY, () => null)

    watch(
        () => toValue(handles),
        (current) => {
            if (!current) {
                return
            }

            const params = Object.fromEntries(
                locales.value.map((item) => [item.code, { [param]: handleForLanguage(current, item.language) ?? "" }])
            )
            setI18nParams(params)
            // For the browser's first render (plugins/i18n-route-params.client.ts).
            storedParams.value = { path: route.path, params }

            const language = locales.value.find((item) => item.code === locale.value)?.language
            const expected = handleForLanguage(current, language)

            if (expected && expected !== routeParamString(route.params[param])) {
                void navigateTo(
                    { name: route.name, params: { ...route.params, [param]: expected }, query: route.query, hash: route.hash },
                    { redirectCode: 301, replace: true }
                )
            }
        },
        { immediate: true }
    )
}
