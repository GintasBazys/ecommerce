import type { ShopLocale } from "~~/shared/locales"

// The privacy policy's sections in order, by the id of each section's heading in the policy components
// (components/Content/PrivacyPolicyEn.vue and PrivacyPolicyLt.vue; a unit test checks both), with their labels for the side rail.
const en = {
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
}

const lt: Record<keyof typeof en, string> = {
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

export const PRIVACY_SECTION_LABELS: Record<ShopLocale, Record<keyof typeof en, string>> = { en, lt }
