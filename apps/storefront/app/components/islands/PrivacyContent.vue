<script setup lang="ts">
import type { InfoPageSection } from "~/types/info-page"

import PrivacyPolicyEn from "~/components/Content/PrivacyPolicyEn.vue"
import PrivacyPolicyLt from "~/components/Content/PrivacyPolicyLt.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useLocalizedCopy } from "~/composables/shared/useLocalizedCopy"
import { formatDate } from "~/utils/formatDate"
import { PRIVACY_SECTION_LABELS } from "~/utils/privacyPolicySections"

// The day the current policy took effect; change it with the text in both languages.
const EFFECTIVE_DATE = "2026-04-25"

// Unlike the other help pages' copy objects, the policy is one component per language: it is a legal text of
// headings, lists and links that is reviewed and changed as a whole, which reads better as markup than as data.
const policy = useLocalizedCopy({ en: PrivacyPolicyEn, lt: PrivacyPolicyLt })
const effectiveDate = formatDate(EFFECTIVE_DATE, { year: "numeric", month: "long", day: "numeric" })

// The side rail's links to the policy's sections.
const sectionLabels = useLocalizedCopy(PRIVACY_SECTION_LABELS)
const sections: InfoPageSection[] = Object.entries(sectionLabels).map(([id, label]) => ({ id, label }))
const page = useInfoPage("privacy")
</script>

<template>
    <InfoPage
        :page="page"
        :updated="effectiveDate"
        :sections="sections"
        :show-help="false"
    >
        <component :is="policy" />
    </InfoPage>
</template>
