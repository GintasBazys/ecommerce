<script setup lang="ts">
import type { InfoPageSection } from "~/types/info-page"

import PrivacyPolicyEn from "~/components/Content/PrivacyPolicyEn.vue"
import PrivacyPolicyLt from "~/components/Content/PrivacyPolicyLt.vue"
import InfoPage from "~/components/Shared/InfoPage.vue"
import { useInfoPage } from "~/composables/shared/useInfoPage"
import { useLocalizedCopy } from "~/composables/shared/useLocalizedCopy"
import { formatDate } from "~/utils/formatDate"

// The day the current policy took effect; change it with the text in both languages.
const EFFECTIVE_DATE = "2026-04-25"

// Unlike the other help pages' copy objects, the policy is one component per language: it is a legal text of
// headings, lists and links that is reviewed and changed as a whole, which reads better as markup than as data.
const policy = useLocalizedCopy({ en: PrivacyPolicyEn, lt: PrivacyPolicyLt })
const effectiveDate = formatDate(EFFECTIVE_DATE, { year: "numeric", month: "long", day: "numeric" })

// The side rail's links to the policy's sections (ids as in the policy components; a unit test checks both).
const sectionLabels = useLocalizedCopy<Record<string, string>>({
    en: {
        controller: "Who we are",
        "data-we-collect": "Data we collect",
        "how-we-use-data": "How we use data",
        "legal-bases": "Legal bases",
        cookies: "Cookies",
        sharing: "Sharing",
        "forms-reviews": "Forms and reviews",
        retention: "Retention",
        transfers: "International transfers",
        security: "Security",
        "your-rights": "Your rights",
        complaints: "Complaints",
        "third-party-links": "Third-party links",
        changes: "Changes",
        contact: "Contact"
    },
    lt: {
        controller: "Kas mes esame",
        "data-we-collect": "Renkami duomenys",
        "how-we-use-data": "Duomenų naudojimas",
        "legal-bases": "Teisiniai pagrindai",
        cookies: "Slapukai",
        sharing: "Duomenų perdavimas",
        "forms-reviews": "Formos ir atsiliepimai",
        retention: "Saugojimas",
        transfers: "Tarptautinis perdavimas",
        security: "Saugumas",
        "your-rights": "Jūsų teisės",
        complaints: "Skundai",
        "third-party-links": "Trečiųjų šalių nuorodos",
        changes: "Pakeitimai",
        contact: "Kontaktai"
    }
})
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
