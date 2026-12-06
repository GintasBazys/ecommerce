import type { Ref, WatchSource } from "vue"

// Changing page or sort keeps the scroll position by default; this brings the reader back to the top of the list.
export function useScrollToListStart(target: Readonly<Ref<HTMLElement | null>>, sources: WatchSource[]): void {
    watch(sources, async () => {
        if (!import.meta.client) {
            return
        }

        await nextTick()
        target.value?.scrollIntoView({ behavior: "smooth", block: "start" })
    })
}
