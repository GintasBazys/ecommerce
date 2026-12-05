import { Select } from "@medusajs/ui";
import { LOCALES, type LocaleOption } from "../lib/locales";

// Radix Select items cannot have an empty value, so "every locale" (null) is selected as ALL.
const ALL = "all";

const toLocale = (value: string): LocaleOption | null => LOCALES.find((locale) => locale.value === value)?.value ?? null;

type LocaleSelectProps = {
  value: LocaleOption | null;
  onChange: (value: LocaleOption | null) => void;
};

// Locale picker for content that is shown in one locale, or in every locale when null.
export const LocaleSelect = ({ value, onChange }: LocaleSelectProps) => (
  <Select value={value ?? ALL} onValueChange={(next) => onChange(toLocale(next))}>
    <Select.Trigger>
      <Select.Value />
    </Select.Trigger>
    <Select.Content>
      <Select.Item value={ALL}>All locales</Select.Item>
      {LOCALES.map((locale) => (
        <Select.Item key={locale.value} value={locale.value}>
          {locale.label}
        </Select.Item>
      ))}
    </Select.Content>
  </Select>
);
