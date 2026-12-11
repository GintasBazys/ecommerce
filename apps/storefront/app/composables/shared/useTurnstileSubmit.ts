import type { ShallowRef } from "vue"
import type { TurnstileChallengeInstance } from "~/types/forms"

import { API_ERROR_CODES, getApiErrorCode } from "~~/shared/api-errors"

// Submit handling for a form protected by <TurnstileChallenge>: one request at a time, a Turnstile
// token for each, and a fresh challenge afterwards because tokens are single use. When no token can
// be had, or the server rejects it, the challenge shows why and the caller sees nothing. Other errors
// from `send` reach the caller.
export function useTurnstileSubmit(challenge: Readonly<ShallowRef<TurnstileChallengeInstance | null>>) {
    const pending = ref<boolean>(false)

    async function submit(send: (turnstileToken: string) => Promise<void>): Promise<void> {
        if (pending.value) {
            return
        }

        pending.value = true

        try {
            const turnstileToken = await challenge.value?.getToken()
            if (turnstileToken) {
                await send(turnstileToken)
            }
        } catch (error: unknown) {
            if (getApiErrorCode(error) !== API_ERROR_CODES.verificationFailed) {
                throw error
            }

            challenge.value?.showVerificationFailed()
        } finally {
            challenge.value?.reset()
            pending.value = false
        }
    }

    return { pending, submit }
}
