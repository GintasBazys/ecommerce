import en from '../../i18n/locales/en.json'

type Messages = { [key: string]: string | Messages }
type Named = Record<string, unknown>

function lookup(key: string): string | undefined {
    const message = key.split('.').reduce<string | Messages | undefined>(
        (node, part) => (node && typeof node === 'object' ? node[part] : undefined),
        en as Messages
    )
    return typeof message === 'string' ? message : undefined
}

// The English translation the app's `t` gives, for unit tests that run without Nuxt: named placeholders,
// "a | b" plural forms picked by count, and the key itself for a missing message, as vue-i18n does.
export function translateEn(key: string, namedOrCount?: Named | number, count?: number): string {
    const message = lookup(key)
    if (message === undefined) {
        return key
    }

    const plural = typeof namedOrCount === 'number' ? namedOrCount : count
    const named: Named = typeof namedOrCount === 'object' ? { ...namedOrCount } : {}
    let text = message

    if (plural !== undefined) {
        named.n ??= plural
        named.count ??= plural
        const forms = message.split(' | ')
        // vue-i18n's default rule: "one | other", or "zero | one | other".
        const index = forms.length === 2 ? (plural === 1 ? 0 : 1) : Math.min(plural, forms.length - 1)
        text = forms[index] ?? message
    }

    return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in named ? String(named[name]) : match))
}

// What `useNuxtApp()` gives app code in unit tests: English for code that reads the language or translates
// (useApiErrorMessage, pageLanguage), and a `$api` that calls the global `$fetch`, which tests stub to see requests.
export function fakeNuxtApp() {
    return {
        $i18n: { t: translateEn, localeProperties: { value: { language: 'en-US' } } },
        $api: (...args: Parameters<typeof $fetch>) => $fetch(...args)
    }
}
