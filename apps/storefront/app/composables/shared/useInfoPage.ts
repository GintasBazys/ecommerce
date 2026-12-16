import type { InfoPageContent, InfoPageId } from "~/utils/info-pages"

import { getInfoPage } from "~/utils/info-pages"

// A help or policy page's copy in the page's language.
export function useInfoPage(id: InfoPageId): InfoPageContent {
    const { t } = useI18n()

    return getInfoPage(id, t)
}
