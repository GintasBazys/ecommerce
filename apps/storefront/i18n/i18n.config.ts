import { lithuanianPlural } from "./plurals"

export default defineI18nConfig(() => ({
    fallbackLocale: "en",
    pluralRules: {
        lt: lithuanianPlural
    }
}))
