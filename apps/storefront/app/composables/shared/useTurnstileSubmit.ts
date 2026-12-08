import type { ShallowRef } from "vue"
import type { TurnstileChallengeInstance } from "~/types/forms"

// Submit handling for a form protected by <TurnstileChallenge>: one request at a time, a Turnstile
// token for each, and a fresh challenge afterwards because tokens are single use. When no token can
// be had, the challenge shows why and `send` is not called. Errors from `send` reach the caller.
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
        } finally {
            challenge.value?.reset()
            pending.value = false
        }
    }

    return { pending, submit }
}
