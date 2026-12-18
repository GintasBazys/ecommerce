// @ts-check
import tsParser from "@typescript-eslint/parser"
import vueParser from "vue-eslint-parser"

import withNuxt from "./.nuxt/eslint.config.mjs"

// Attributes a shopper sees or hears. Their text, like text between tags, must come from the message files ($t),
// or it stays English on /lt.
const TEXT_ATTRIBUTES = ["title", "aria-label", "aria-description", "aria-roledescription", "aria-valuetext", "aria-placeholder", "alt", "placeholder", "label"]
const boundTextAttribute = `VAttribute[directive=true][key.argument.name=/^(${TEXT_ATTRIBUTES.join("|")})$/]`
const TRANSLATED_TEXT_SELECTORS = [
    {
        // A string of words in a bound text attribute (`:alt="title || 'Product image'"`), not a message key or an
        // argument ("quantity"): letters around a space, or one capitalized word.
        selector: `${boundTextAttribute} Literal[value=/\\p{L}\\s+\\p{L}|^\\p{Lu}\\p{Ll}+$/u]`,
        message: "Translate this text with $t: it stays English on /lt.",
    },
    {
        selector: `${boundTextAttribute} TemplateElement[value.raw=/\\p{L}{2,}/u]`,
        message: "Translate this text with $t (named placeholders for the values): it stays English on /lt.",
    },
]

export default withNuxt({}, {
    languageOptions: {
        parser: vueParser,
        parserOptions: {
            parser: tsParser,
            ecmaVersion: 2022,
            sourceType: "module",
            extraFileExtensions: [".vue"],
        },
    },
    rules: {
        "vue/html-self-closing": [
            "error",
            {
                html: {
                    void: "always",
                    normal: "never",
                    component: "always",
                },
                svg: "always",
                math: "always",
            },
        ],
        "no-console": ["warn", { allow: ["warn", "error"] }],
        "no-debugger": "warn",
        "prefer-const": ["error", { destructuring: "all" }],
        "no-var": "error",
        "object-shorthand": ["error", "always"],
        "arrow-body-style": ["warn", "as-needed"],
        "consistent-return": "warn",
        "default-case-last": "error",
        "no-return-await": "error",
        "no-useless-return": "error",
        "no-else-return": ["warn", { allowElseIf: false }],
        "prefer-template": "warn",
        "no-unused-vars": "off",
        "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
        "vue/no-unused-components": "warn",
        "vue/require-v-for-key": "error",
        "vue/no-mutating-props": "error",
        "vue/require-default-prop": "warn",
        "vue/require-explicit-emits": "error",
        "vue/no-v-html": "warn",
        "vue/padding-line-between-blocks": ["warn", "always"],
        "vue/html-indent": ["error", 4, { baseIndent: 1 }],
        "import/order": [
            "warn",
            {
                groups: ["builtin", "external", "internal", ["parent", "sibling", "index"], "object", "type"],
                "newlines-between": "always",
                alphabetize: { order: "asc", caseInsensitive: true },
            },
        ],
        "import/newline-after-import": "warn",
        "import/no-duplicates": "error",
        curly: [1, "all"],
        // NuxtImg and NuxtPicture render an inline onerror handler during SSR, which the
        // Content-Security-Policy blocks. Shared/NuxtImage removes it.
        "vue/no-restricted-syntax": [
            "error",
            {
                selector: "VElement[rawName=/^(NuxtImg|NuxtPicture|nuxt-img|nuxt-picture)$/]",
                message: "Import ~/components/Shared/NuxtImage.vue instead: NuxtImg and NuxtPicture render an inline onerror handler the Content-Security-Policy blocks.",
            },
            ...TRANSLATED_TEXT_SELECTORS,
        ],
        "vue/no-bare-strings-in-template": [
            "error",
            {
                attributes: { "/.+/": TEXT_ATTRIBUTES },
                // Words only: symbols and numbers ("←", "★", "+370") need no translation, nor do the shop's name and
                // the example values of the email and order number fields.
                allowlist: ["Medusa Commerce", "name@example.com", "order_", "/[^\\p{L}]+/u"],
            },
        ],
    },
}, {
    // App code calls the API through `$api` and `useApi()`, which send the page's language (app/plugins/api.ts).
    files: ["app/**/*.ts", "app/**/*.vue"],
    ignores: ["app/plugins/api.ts"],
    rules: {
        "no-restricted-syntax": [
            "error",
            {
                selector: "CallExpression[callee.name=/^(\\$fetch|useFetch|useLazyFetch|useRequestFetch)$/]",
                message: "Call the API through useNuxtApp().$api or useApi() (app/plugins/api.ts), which send the page's language.",
            },
        ],
    },
}, {
    files: ["app/components/Shared/NuxtImage.vue"],
    rules: {
        "vue/no-restricted-syntax": ["error", ...TRANSLATED_TEXT_SELECTORS],
    },
}, {
    // The privacy policy is one component per language, written in that language (islands/PrivacyContent.vue).
    files: ["app/components/Content/PrivacyPolicy*.vue"],
    rules: {
        "vue/no-bare-strings-in-template": "off",
    },
})
