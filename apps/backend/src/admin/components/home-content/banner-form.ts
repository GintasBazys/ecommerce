import type { HomeBanner, LocaleOption, Placement, UploadedImage } from "./types";

export type BannerFormState = {
  placement: Placement;
  locale: LocaleOption | "all";
  title: string;
  subtitle: string;
  alt_text: string;
  link_url: string;
  image: UploadedImage | null;
  mobile_image: UploadedImage | null;
  is_active: boolean;
  starts_at: string;
  ends_at: string;
  sort_order: string;
};

export const emptyBannerForm: BannerFormState = {
  placement: "hero",
  locale: "all",
  title: "",
  subtitle: "",
  alt_text: "",
  link_url: "",
  image: null,
  mobile_image: null,
  is_active: true,
  starts_at: "",
  ends_at: "",
  sort_order: "0",
};

const toDateTimeLocalValue = (value?: string | null) => {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const timezoneOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 16);
};

export const getFormStateFromBanner = (banner: HomeBanner): BannerFormState => ({
  placement: banner.placement,
  locale: banner.locale ?? "all",
  title: banner.title,
  subtitle: banner.subtitle ?? "",
  alt_text: banner.alt_text,
  link_url: banner.link_url,
  image: { url: banner.image_url, file_id: banner.image_file_id },
  // Static storefront assets (seeded banners) have no file id; keep them so saving does not drop the image.
  mobile_image: banner.mobile_image_url ? { url: banner.mobile_image_url, file_id: banner.mobile_image_file_id ?? "" } : null,
  is_active: banner.is_active,
  starts_at: toDateTimeLocalValue(banner.starts_at),
  ends_at: toDateTimeLocalValue(banner.ends_at),
  sort_order: String(banner.sort_order ?? 0),
});

export const buildBannerPayload = (form: BannerFormState) => ({
  placement: form.placement,
  locale: form.locale === "all" ? null : form.locale,
  title: form.title.trim(),
  subtitle: form.subtitle.trim() || null,
  alt_text: form.alt_text.trim(),
  link_url: form.link_url.trim(),
  image_url: form.image?.url ?? "",
  image_file_id: form.image?.file_id ?? "",
  mobile_image_url: form.mobile_image?.url ?? null,
  mobile_image_file_id: form.mobile_image?.file_id || null,
  is_active: form.is_active,
  starts_at: form.starts_at || null,
  ends_at: form.ends_at || null,
  sort_order: Number(form.sort_order || 0),
});

export const isBannerFormComplete = (form: BannerFormState) =>
  Boolean(form.title.trim() && form.alt_text.trim() && form.link_url.trim() && form.image);
