// `useFetch` for this server's API: the same options and types, but through `$api` (app/plugins/api.ts), so every
// request carries the page's language. Pass `lazy: true` for useLazyFetch's behaviour.
export const useApi = createUseFetch(() => ({ $fetch: useNuxtApp().$api as typeof $fetch }))
