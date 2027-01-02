import type { H3Event } from "h3"
import type { SocialProvider } from "~~/shared/social-providers"

import { serverFailure } from "#server/utils/errors"
import { fetchMedusaJson } from "#server/utils/medusa-proxy"
import { isSecureRequest } from "#server/utils/request"

// Ties a Google or Facebook sign-in to the browser that started it. Medusa only knows that the shop issued the
// OAuth `state`, not to whom, so without this cookie a link or form on another site could sign a shopper in to
// someone else's account.
const SOCIAL_STATE_COOKIE = "social_auth_state"
// As long as Medusa keeps a state.
const SOCIAL_STATE_TTL_SECONDS = 20 * 60

const cookieOptions = (event: H3Event) => ({
    path: "/",
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isSecureRequest(event)
})

// Gets the provider's sign-in URL from Medusa and remembers its state. Starting again replaces the state.
export async function startSocialSignIn(event: H3Event, provider: SocialProvider) {
    const { location } = await fetchMedusaJson<{ location?: string }>(event, `/auth/customer/${provider}`, { method: "POST" })
    const state = URL.parse(location ?? "")?.searchParams.get("state")

    if (!location || !state) {
        throw serverFailure(502, `Medusa returned no ${provider} sign-in URL with a state`)
    }

    setCookie(event, SOCIAL_STATE_COOKIE, state, { ...cookieOptions(event), maxAge: SOCIAL_STATE_TTL_SECONDS })
    return { location }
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
