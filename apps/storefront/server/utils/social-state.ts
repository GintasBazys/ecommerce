import type { H3Event } from "h3"

import { isSecureRequest } from "#server/utils/request"

// Ties a Google or Facebook sign-in to the browser that started it. Medusa only knows that the shop issued the
// OAuth `state`, not to whom, so without this cookie a link or form on another site could sign a shopper in to
// someone else's account.
export const SOCIAL_STATE_COOKIE = "social_auth_state"
// As long as Medusa keeps a Google state; Facebook's expires sooner.
const SOCIAL_STATE_TTL_SECONDS = 20 * 60

const cookieOptions = (event: H3Event) => ({
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureRequest(event)
})

// Remembers the state in the provider URL Medusa answered with. Starting again replaces it.
export function rememberSocialState(event: H3Event, location: string | null | undefined): void {
    const state = location && URL.canParse(location) ? new URL(location).searchParams.get("state") : null

    if (state) {
        setCookie(event, SOCIAL_STATE_COOKIE, state, { ...cookieOptions(event), maxAge: SOCIAL_STATE_TTL_SECONDS })
    }
}

// True once for the state this browser started with. A wrong state leaves the cookie alone, so another site cannot
// cancel a sign-in in progress.
export function consumeSocialState(event: H3Event, state: unknown): boolean {
    const expected = getCookie(event, SOCIAL_STATE_COOKIE)

    if (!expected || state !== expected) {
        return false
    }

    deleteCookie(event, SOCIAL_STATE_COOKIE, cookieOptions(event))
    return true
}
