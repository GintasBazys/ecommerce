// Puts the request's CSP nonce (created by server/plugins/csp.ts) on every script and script preload
// the head renders: Nuxt's entry, importmap and payload scripts, useHead scripts and JSON-LD. Page
// content is never touched, so a <script> that reached the body through v-html stays blocked.

type ResolvedTag = {
    tag: string
    props: Record<string, string>
}

function needsNonce({ tag, props }: ResolvedTag): boolean {
    if (tag === "script") {
        return true
    }

    return tag === "link" && (props.rel === "modulepreload" || (props.rel === "preload" && props.as === "script"))
}

export function addCspNonce(tags: ResolvedTag[], nonce: string): void {
    for (const tag of tags) {
        if (needsNonce(tag)) {
            tag.props.nonce = nonce
        }
    }
}

export default defineNuxtPlugin({
    name: "csp-nonce",
    setup(nuxtApp) {
        const event = useRequestEvent()
        const nonce: unknown = event?.context.cspNonce
        const head = nuxtApp.ssrContext?.head

        if (!event || typeof nonce !== "string" || !head) {
            return
        }

        head.use({
            key: "csp-nonce",
            hooks: {
                "tags:resolve": ({ tags }) => {
                    addCspNonce(tags, nonce)
                }
            }
        })
        // Tells server/plugins/csp.ts the page's scripts carry the nonce, so the policy can be sent.
        event.context.cspNonceApplied = true
    }
})
