// Restores the first page's language params (stored by useLocalizedRouteSlug on the server) before the app
// hydrates, so the header's language switcher renders the same links as the server's HTML.
import { I18N_ROUTE_PARAMS_META_KEY, I18N_ROUTE_PARAMS_STATE_KEY, type I18nRouteParams } from "~/utils/i18nRouteParams"

export default defineNuxtPlugin({
    name: "i18n-route-params",
    dependsOn: ["i18n:plugin"],
    setup() {
        const stored = useState<I18nRouteParams | null>(I18N_ROUTE_PARAMS_STATE_KEY, () => null)
        if (!stored.value) {
            return
        }

        // The router resolves the first page after plugins run, so the params go on that route as it resolves.
        const router = useRouter()
        const removeGuard = router.beforeResolve((to) => {
            removeGuard()
            if (stored.value && stored.value.path === to.path) {
                to.meta[I18N_ROUTE_PARAMS_META_KEY] = stored.value.params
            }
        })
    }
})
