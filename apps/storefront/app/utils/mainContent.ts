// The page's main landmark, rendered by AppShell. The skip link, focus after navigation and the cookie
// banner all send keyboard focus here.
export const MAIN_CONTENT_ID = "main-content"

export function focusMainContent(): void {
    document.getElementById(MAIN_CONTENT_ID)?.focus({ preventScroll: true })
}
