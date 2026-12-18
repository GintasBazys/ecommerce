<script setup lang="ts">
import type { ShopLocale } from "~~/shared/locales"

// Links to this page in each language. Plain links keep every version reachable without JavaScript
// and let search engines follow them. SwitchLocalePathLink settles each language's path after the page
// has set its handles (useLocalizedRouteSlug), so the server's links match the client's. Choosing a language also
// remembers it (useLanguagePreference), so English URLs opened later lead back to it.
// Switching loads the page afresh, so the cart, header categories and everything else already fetched come
// back from Medusa in the new language (see app/plugins/api.ts).
import { useLanguagePreference } from "~/composables/shared/useLanguagePreference"

type Variant = "inline" | "panel"

const { variant = "inline" } = defineProps<{
    variant?: Variant
}>()

const emit = defineEmits<{
    navigate: []
}>()

const { locale, locales, t } = useI18n()
const labelId = useId()
const languagePreference = useLanguagePreference()

function choose(code: ShopLocale): void {
    languagePreference.value = code
    emit("navigate")
}

const items = computed(() =>
    locales.value.map((item) => ({
        code: item.code,
        name: item.name ?? item.code,
        language: item.language,
        current: item.code === locale.value
    }))
)

const FOCUS = "transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"

// Inline sits in the desktop header and shows language codes; panel fills a mobile drawer panel with
// full names and a visible label. Both name the nav with the same label element.
type VariantStyle = { label: string, list: string, item?: string, link: string, current: string, other: string, text: "code" | "name" }

const STYLES: Record<Variant, VariantStyle> = {
    inline: {
        label: "sr-only",
        list: "flex items-center gap-1",
        link: `inline-flex min-h-9 items-center rounded-full px-2 font-semibold uppercase ${FOCUS}`,
        current: "text-ink-primary underline decoration-slate-300 underline-offset-4",
        other: "text-ink-subtle hover:text-accent-900",
        text: "code"
    },
    panel: {
        label: "ui-drawer-panel-label",
        list: "flex gap-2",
        item: "flex flex-1",
        link: `inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 text-sm font-semibold ${FOCUS}`,
        current: "border-brand bg-brand text-white",
        other: "border-slate-200 bg-white text-ink-secondary hover:border-accent-300 hover:text-accent-900",
        text: "name"
    }
}

const styles = computed(() => STYLES[variant])
</script>

<template>
    <nav :aria-labelledby="labelId">
        <p :id="labelId" :class="styles.label">{{ t("language.label") }}</p>
        <ul :class="styles.list">
            <li v-for="item in items" :key="item.code" :class="styles.item">
                <SwitchLocalePathLink
                    :locale="item.code"
                    external
                    :lang="item.language"
                    :hreflang="item.language"
                    :aria-current="item.current ? 'true' : undefined"
                    :aria-label="item.current ? item.name : t('language.switchTo', { name: item.name })"
                    :class="[styles.link, item.current ? styles.current : styles.other]"
                    @click="choose(item.code)"
                >
                    {{ item[styles.text] }}
                </SwitchLocalePathLink>
            </li>
        </ul>
    </nav>
</template>
