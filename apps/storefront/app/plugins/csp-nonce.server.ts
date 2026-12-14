// Puts the request's CSP nonce (created by server/plugins/csp.ts) on every script and script preload
// the head renders: Nuxt's entry, importmap and payload scripts, useHead scripts and JSON-LD. Page
// content is never touched, so a <script> that reached the body through v-html stays blocked.
// server/plugins/csp.ts sends the policy only once it finds the nonce in the rendered head.
import type { HeadTag } from "@unhead/vue"

function needsNonce({ tag, props }: HeadTag): boolean {
    if (tag === "script") {
        return true
    }

    return tag === "link" && (props.rel === "modulepreload" || (props.rel === "preload" && props.as === "script"))
}

export function addCspNonce(tags: HeadTag[], nonce: string): void {
    for (const tag of tags) {
        if (needsNonce(tag)) {
            tag.props.nonce = nonce
        }
    }
}

export default defineNuxtPlugin({
    name: "csp-nonce",
    setup(nuxtApp) {
        const nonce = useRequestEvent()?.context.cspNonce
        const head = nuxtApp.ssrContext?.head

        if (!nonce || !head) {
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
    }
})
