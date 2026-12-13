import { addCspNonce } from "~/utils/csp-nonce"

// Puts the request's CSP nonce (created by server/plugins/csp.ts) on every script and script preload
// the head renders: Nuxt's entry, importmap and payload scripts, useHead scripts and JSON-LD. Page
// content is never touched, so a <script> that reached the body through v-html stays blocked.
export default defineNuxtPlugin({
    name: "csp-nonce",
    setup(nuxtApp) {
        const nonce: unknown = useRequestEvent()?.context.cspNonce
        const head = nuxtApp.ssrContext?.head

        if (typeof nonce !== "string" || !head) {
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
