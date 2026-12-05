import type { ContentLocale } from "../../lib/locale";

// Storefront locales that admin-managed content can be written for; the API validates against the same list.
export type LocaleOption = ContentLocale;

export const LOCALES: { value: LocaleOption; label: string }[] = [
  { value: "en", label: "English" },
  { value: "lt", label: "Lithuanian" },
];
