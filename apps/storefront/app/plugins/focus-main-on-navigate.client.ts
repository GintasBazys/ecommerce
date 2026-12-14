// After client-side navigation to another page, move focus to the new page's main content, as a full page
// load would: otherwise focus stays on a link that may no longer exist and screen readers announce nothing.
// The first page of a visit, query-only changes (filters, sorting, pagination) and links to an anchor keep
// focus where it is.
import { focusMainContent } from "~/utils/mainContent"

export default defineNuxtPlugin((nuxtApp) => {
    const route = useRoute()
    let lastPath = route.path

    nuxtApp.hook("page:finish", () => {
        if (route.path !== lastPath && !route.hash) {
            focusMainContent()
        }

        lastPath = route.path
    })
})
