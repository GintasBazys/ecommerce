// The app's translate function (`t` from useI18n or useNuxtApp().$i18n), for helpers that build copy outside
// a component and take it as an argument.
export type Translate = (key: string, named?: Record<string, unknown>) => string
