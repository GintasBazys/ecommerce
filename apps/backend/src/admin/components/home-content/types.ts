export type Placement = "hero" | "hero_side" | "promo";
export type LocaleOption = "en" | "lt";

export type HomeBanner = {
  id: string;
  placement: Placement;
  locale: LocaleOption | null;
  title: string;
  subtitle: string | null;
  alt_text: string;
  link_url: string;
  image_url: string;
  image_file_id: string;
  mobile_image_url: string | null;
  mobile_image_file_id: string | null;
  is_active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  sort_order: number;
};

export type HomeSeoBlock = {
  id: string;
  locale: LocaleOption;
  heading: string;
  content_html: string;
  is_active: boolean;
};

export type UploadedImage = { url: string; file_id: string };

export const PLACEMENTS: { value: Placement; label: string; hint: string }[] = [
  { value: "hero", label: "Hero carousel", hint: "Main slider, about 1600 × 640 px (mobile image about 800 × 800 px)." },
  { value: "hero_side", label: "Hero side tiles", hint: "Two tiles stacked beside the slider on desktop, about 800 × 320 px." },
  { value: "promo", label: "Promo tiles", hint: "Row of three tiles between product rails, about 800 × 400 px." },
];

export const LOCALES: { value: LocaleOption; label: string }[] = [
  { value: "en", label: "English" },
  { value: "lt", label: "Lithuanian" },
];
