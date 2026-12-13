// After client-side navigation to another page, move focus to the new page's main content, as a full page
// load would: otherwise focus stays on a link that may no longer exist and screen readers announce nothing.
// Query-only changes (filters, sorting, pagination) and links to an anchor keep focus where it is.
export default defineNuxtPlugin((nuxtApp) => {
    let focusPending = false

    useRouter().afterEach((to, from) => {
        // The initial navigation comes from the router's start location, which matches no route: the page
        // has just loaded, so focus stays at the top where the skip link is.
        focusPending = from.matched.length > 0 && to.path !== from.path && !to.hash
    })

    nuxtApp.hook("page:finish", () => {
        if (focusPending) {
            focusPending = false
            document.getElementById("main-content")?.focus({ preventScroll: true })
        }
    })
})
