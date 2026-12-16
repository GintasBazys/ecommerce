<script setup lang="ts">
// Links to this page in each language. Plain links keep every version reachable without JavaScript
// and let search engines follow them; the module stores the choice in its cookie on navigation.
const { variant = "inline" } = defineProps<{
    variant?: "inline" | "panel"
}>()

const emit = defineEmits<{
    navigate: []
}>()

const { locale, locales, t } = useI18n()
const switchLocalePath = useSwitchLocalePath()

const items = computed(() =>
    locales.value.map((item) => ({
        code: item.code,
        name: item.name ?? item.code,
        language: item.language,
        path: switchLocalePath(item.code),
        current: item.code === locale.value
    }))
)

const linkClass = computed<string>(() =>
    variant === "panel"
        ? "inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 text-sm font-semibold transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
        : "inline-flex min-h-9 items-center rounded-full px-2 font-semibold uppercase transition focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden"
)

function stateClass(current: boolean): string {
    if (variant === "panel") {
        return current ? "border-brand bg-brand text-white" : "border-slate-200 bg-white text-ink-secondary hover:border-accent-300 hover:text-accent-900"
    }

    return current ? "text-ink-primary underline decoration-slate-300 underline-offset-4" : "text-ink-subtle hover:text-accent-900"
}
</script>

<template>
    <nav :aria-label="t('language.label')">
        <ul :class="variant === 'panel' ? 'flex gap-2' : 'flex items-center gap-1'">
            <li v-for="item in items" :key="item.code" :class="variant === 'panel' ? 'flex flex-1' : undefined">
                <NuxtLink
                    :to="item.path"
                    :lang="item.language"
                    :hreflang="item.language"
                    :aria-current="item.current ? 'true' : undefined"
                    :aria-label="item.current ? item.name : t('language.switchTo', { name: item.name })"
                    :class="[linkClass, stateClass(item.current)]"
                    @click="emit('navigate')"
                >
                    {{ variant === "panel" ? item.name : item.code }}
                </NuxtLink>
            </li>
        </ul>
    </nav>
</template>
