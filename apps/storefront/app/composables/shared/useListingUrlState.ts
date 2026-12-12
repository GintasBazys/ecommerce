import type { WritableComputedRef } from "vue"
import type { LocationQuery, LocationQueryRaw } from "vue-router"
import type { ActiveCategoryFilterChip, CategoryPriceSelection } from "~/types/category-listing"

import { type CategoryListFilterKey, type CategoryListingState, EMPTY_CATEGORY_FILTERS, withoutFilterChip } from "~/utils/categoryListing"
import { parsePageQuery } from "~/utils/pagination"

// Divides evenly into the 2, 3 and 4 column grids.
export const LISTING_PAGE_SIZE = 24

type UseListingUrlStateOptions<State extends CategoryListingState> = {
    parse: (query: LocationQuery) => State
    toQuery: (state: State, page: number) => LocationQueryRaw
}

// A product listing's filters, sort and page, kept in the URL of the current page (category or search).
// Every control writes the URL and the listing follows it, so back/forward, shared links and the server
// render all agree.
export function useListingUrlState<State extends CategoryListingState>({ parse, toQuery }: UseListingUrlStateOptions<State>) {
    const route = useRoute()
    const router = useRouter()

    // A change being written to the URL. It shows at once (a ticked box stays ticked), and further changes
    // made before the URL catches up build on it instead of on the stale URL.
    const pending = shallowRef<{ state: State; page: number } | null>(null)
    let lastNavigation = 0

    const state = computed<State>(() => pending.value?.state ?? parse(route.query))
    const currentPage = computed<number>(() => pending.value?.page ?? parsePageQuery(route.query.page))
    const offset = computed<number>(() => (currentPage.value - 1) * LISTING_PAGE_SIZE)

    async function navigate(nextState: State, page: number, mode: "push" | "replace" = "replace"): Promise<void> {
        const navigation = ++lastNavigation
        pending.value = { state: nextState, page }

        try {
            await router[mode]({ path: route.path, query: toQuery(nextState, page) })
        } finally {
            if (navigation === lastNavigation) {
                pending.value = null
            }
        }
    }

    // Any change to the filters or sort starts again from the first page.
    function setState(nextState: State): void {
        void navigate(nextState, 1)
    }

    function stateModel<K extends "sort" | CategoryListFilterKey | "inStockOnly">(key: K): WritableComputedRef<State[K]> {
        return computed<State[K]>({
            get: () => state.value[key],
            set: (value) => {
                const nextState = { ...state.value }
                nextState[key] = value
                setState(nextState)
            }
        })
    }

    // Both ends of the price range change together, so a preset is one navigation rather than two.
    const selectedPrice = computed<CategoryPriceSelection>({
        get: () => ({ min: state.value.minPrice, max: state.value.maxPrice }),
        set: ({ min, max }) => setState({ ...state.value, minPrice: min, maxPrice: max })
    })

    // Page links keep the active filters and sort.
    function pageHref(page: number): string {
        return router.resolve({ path: route.path, query: toQuery(state.value, page) }).href
    }

    function clearAllFilters(): void {
        setState({ ...state.value, ...EMPTY_CATEGORY_FILTERS })
    }

    function removeFilterChip(chip: ActiveCategoryFilterChip): void {
        setState(withoutFilterChip(state.value, chip))
    }

    return { state, currentPage, offset, navigate, stateModel, selectedPrice, pageHref, clearAllFilters, removeFilterChip }
}
