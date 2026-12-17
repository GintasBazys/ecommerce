// A page's route params per language (useSetI18nParams), kept in Nuxt state so they travel to the browser
// in the payload. The server knows them only once the page has loaded its data, after the header was
// rendered; SwitchLocalePathLink fixes the header's HTML, and the i18n-route-params plugin puts them back
// on the route before hydration, so the browser renders the same language links (see useLocalizedRouteSlug).
export type I18nRouteParams = { path: string, params: Record<string, Record<string, string>> }

export const I18N_ROUTE_PARAMS_STATE_KEY = "i18n-route-params"

// Where @nuxtjs/i18n keeps useSetI18nParams' values on the route (route.meta), an internal of the module.
// A change shows up as a hydration mismatch in the language switcher on product and category pages.
export const I18N_ROUTE_PARAMS_META_KEY = "nuxtI18nInternal"
