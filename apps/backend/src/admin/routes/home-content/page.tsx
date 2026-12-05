import { defineRouteConfig } from "@medusajs/admin-sdk";
import { House } from "@medusajs/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { Button, Checkbox, Container, FocusModal, Heading, Input, Label, Select, Tabs, Text, Textarea, Toaster, toast } from "@medusajs/ui";
import { sdk } from "../../lib/sdk";

type Placement = "hero" | "hero_side" | "promo";
type LocaleOption = "en" | "lt";

type HomeBanner = {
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

type HomeSeoBlock = {
  id: string;
  locale: LocaleOption;
  heading: string;
  content_html: string;
  is_active: boolean;
};

type UploadedImage = { url: string; file_id: string };

type BannerFormState = {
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

const PLACEMENTS: { value: Placement; label: string; hint: string }[] = [
  { value: "hero", label: "Hero carousel", hint: "Main slider, about 1600 × 640 px (mobile image about 800 × 800 px)." },
  { value: "hero_side", label: "Hero side tiles", hint: "Two tiles stacked beside the slider on desktop, about 800 × 320 px." },
  { value: "promo", label: "Promo tiles", hint: "Row of three tiles between product rails, about 800 × 400 px." },
];

const LOCALES: { value: LocaleOption; label: string }[] = [
  { value: "en", label: "English" },
  { value: "lt", label: "Lithuanian" },
];

const emptyBannerForm: BannerFormState = {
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

const getFormStateFromBanner = (banner: HomeBanner): BannerFormState => ({
  placement: banner.placement,
  locale: banner.locale ?? "all",
  title: banner.title,
  subtitle: banner.subtitle ?? "",
  alt_text: banner.alt_text,
  link_url: banner.link_url,
  image: { url: banner.image_url, file_id: banner.image_file_id },
  mobile_image: banner.mobile_image_url && banner.mobile_image_file_id ? { url: banner.mobile_image_url, file_id: banner.mobile_image_file_id } : null,
  is_active: banner.is_active,
  starts_at: toDateTimeLocalValue(banner.starts_at),
  ends_at: toDateTimeLocalValue(banner.ends_at),
  sort_order: String(banner.sort_order ?? 0),
});

const buildBannerPayload = (form: BannerFormState) => ({
  placement: form.placement,
  locale: form.locale === "all" ? null : form.locale,
  title: form.title.trim(),
  subtitle: form.subtitle.trim() || null,
  alt_text: form.alt_text.trim(),
  link_url: form.link_url.trim(),
  image_url: form.image?.url ?? "",
  image_file_id: form.image?.file_id ?? "",
  mobile_image_url: form.mobile_image?.url ?? null,
  mobile_image_file_id: form.mobile_image?.file_id ?? null,
  is_active: form.is_active,
  starts_at: form.starts_at || null,
  ends_at: form.ends_at || null,
  sort_order: Number(form.sort_order || 0),
});

const isBannerFormComplete = (form: BannerFormState) =>
  Boolean(form.title.trim() && form.alt_text.trim() && form.link_url.trim() && form.image);

// Relative URLs are static storefront assets (for example seeded banners), which the admin cannot load.
const isStorefrontAsset = (url: string) => url.startsWith("/");

const BannerPreview = ({ url, className }: { url: string; className: string }) =>
  isStorefrontAsset(url) ? (
    <div className={`bg-ui-bg-subtle text-ui-fg-subtle txt-compact-xsmall flex items-center justify-center rounded-md p-2 text-center ${className}`}>
      Storefront asset
      <br />
      {url.split("/").pop()}
    </div>
  ) : (
    <img src={url} alt="" className={`rounded-md object-cover ${className}`} />
  );

const formatDateTime = (value?: string | null) => (value ? new Date(value).toLocaleString() : "Not scheduled");

const uploadImage = async (file: File): Promise<UploadedImage> => {
  const response = await sdk.admin.upload.create({ files: [file] });
  const uploaded = response.files?.[0];

  if (!uploaded) {
    throw new Error("Upload returned no file");
  }

  return { url: uploaded.url, file_id: uploaded.id };
};

type ImageFieldProps = {
  label: string;
  hint: string;
  value: UploadedImage | null;
  onChange: (value: UploadedImage | null) => void;
  optional?: boolean;
};

const ImageField = ({ label, hint, value, onChange, optional = false }: ImageFieldProps) => {
  const [uploading, setUploading] = useState(false);

  const onFileSelect = async (files: FileList | null) => {
    const file = files?.[0];

    if (!file) {
      return;
    }

    setUploading(true);

    try {
      onChange(await uploadImage(file));
    } catch {
      toast.error("Failed to upload image");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <Label>
        {label}
        {optional ? <span className="text-ui-fg-muted"> (Optional)</span> : null}
      </Label>
      <Text size="small" className="text-ui-fg-subtle">
        {hint}
      </Text>
      {value ? (
        <div className="flex items-center gap-3">
          <BannerPreview url={value.url} className="border-ui-border-base h-20 w-32 border" />
          {optional ? (
            <Button size="small" variant="secondary" type="button" onClick={() => onChange(null)}>
              Remove
            </Button>
          ) : null}
        </div>
      ) : null}
      <input
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        disabled={uploading}
        onChange={(event) => onFileSelect(event.target.files)}
        className="txt-small"
      />
      {uploading ? (
        <Text size="small" className="text-ui-fg-subtle">
          Uploading...
        </Text>
      ) : null}
    </div>
  );
};

type BannerFormFieldsProps = {
  form: BannerFormState;
  onChange: (updater: (current: BannerFormState) => BannerFormState) => void;
};

const BannerFormFields = ({ form, onChange }: BannerFormFieldsProps) => {
  const placementHint = PLACEMENTS.find((placement) => placement.value === form.placement)?.hint ?? "";

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Placement</Label>
          <Select value={form.placement} onValueChange={(value) => onChange((current) => ({ ...current, placement: value as Placement }))}>
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              {PLACEMENTS.map((placement) => (
                <Select.Item key={placement.value} value={placement.value}>
                  {placement.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
        <div className="flex flex-col gap-2">
          <Label>Language</Label>
          <Select
            value={form.locale}
            onValueChange={(value) => onChange((current) => ({ ...current, locale: value as BannerFormState["locale"] }))}
          >
            <Select.Trigger>
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="all">All languages</Select.Item>
              {LOCALES.map((locale) => (
                <Select.Item key={locale.value} value={locale.value}>
                  {locale.label}
                </Select.Item>
              ))}
            </Select.Content>
          </Select>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <Label>Title</Label>
        <Input value={form.title} onChange={(e) => onChange((current) => ({ ...current, title: e.target.value }))} />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Subtitle (Optional)</Label>
        <Textarea rows={2} value={form.subtitle} onChange={(e) => onChange((current) => ({ ...current, subtitle: e.target.value }))} />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Image alt text</Label>
        <Input
          placeholder="Describe what the image shows"
          value={form.alt_text}
          onChange={(e) => onChange((current) => ({ ...current, alt_text: e.target.value }))}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Link</Label>
        <Input
          placeholder="/special-offers or https://..."
          value={form.link_url}
          onChange={(e) => onChange((current) => ({ ...current, link_url: e.target.value }))}
        />
        <Text size="small" className="text-ui-fg-subtle">
          Storefront paths are opened in the shopper's language automatically.
        </Text>
      </div>

      <ImageField label="Image" hint={placementHint} value={form.image} onChange={(image) => onChange((current) => ({ ...current, image }))} />

      {form.placement === "hero" ? (
        <ImageField
          label="Mobile image"
          hint="Shown on small screens instead of the main image."
          optional
          value={form.mobile_image}
          onChange={(mobile_image) => onChange((current) => ({ ...current, mobile_image }))}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Starts at</Label>
          <Input type="datetime-local" value={form.starts_at} onChange={(e) => onChange((current) => ({ ...current, starts_at: e.target.value }))} />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Ends at</Label>
          <Input type="datetime-local" value={form.ends_at} onChange={(e) => onChange((current) => ({ ...current, ends_at: e.target.value }))} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Sort order</Label>
          <Input type="number" value={form.sort_order} onChange={(e) => onChange((current) => ({ ...current, sort_order: e.target.value }))} />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2">
            <Checkbox
              checked={form.is_active}
              onCheckedChange={(checked) => onChange((current) => ({ ...current, is_active: checked === true }))}
            />
            <Text size="small" weight="plus">
              Active
            </Text>
          </label>
        </div>
      </div>
    </div>
  );
};

const BannersTab = () => {
  const queryClient = useQueryClient();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<BannerFormState>(emptyBannerForm);

  const { data, isLoading } = useQuery<{ home_banners: HomeBanner[] }>({
    queryKey: ["home-content-banners"],
    queryFn: () => sdk.client.fetch("/admin/home-content/banners"),
  });

  const bannersByPlacement = useMemo(
    () => PLACEMENTS.map((placement) => ({ ...placement, banners: (data?.home_banners ?? []).filter((banner) => banner.placement === placement.value) })),
    [data?.home_banners]
  );

  const closeModal = () => {
    setModalOpen(false);
    setEditingId(null);
    setForm(emptyBannerForm);
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch(editingId ? `/admin/home-content/banners/${editingId}` : "/admin/home-content/banners", {
        method: "POST",
        body: buildBannerPayload(form),
      }),
    onSuccess: () => {
      toast.success(editingId ? "Banner updated" : "Banner created");
      queryClient.invalidateQueries({ queryKey: ["home-content-banners"] });
      closeModal();
    },
    onError: () => toast.error("Failed to save banner"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/home-content/banners/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Banner deleted");
      queryClient.invalidateQueries({ queryKey: ["home-content-banners"] });
    },
    onError: () => toast.error("Failed to delete banner"),
  });

  const openCreate = (placement: Placement) => {
    setEditingId(null);
    setForm({ ...emptyBannerForm, placement });
    setModalOpen(true);
  };

  const openEdit = (banner: HomeBanner) => {
    setEditingId(banner.id);
    setForm(getFormStateFromBanner(banner));
    setModalOpen(true);
  };

  return (
    <div className="flex flex-col gap-6 px-6 py-4">
      {isLoading ? (
        <Text size="small" className="text-ui-fg-subtle">
          Loading banners...
        </Text>
      ) : null}

      {bannersByPlacement.map((group) => (
        <section key={group.value} className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <Heading level="h3">{group.label}</Heading>
              <Text size="small" className="text-ui-fg-subtle">
                {group.hint}
              </Text>
            </div>
            <Button size="small" variant="secondary" onClick={() => openCreate(group.value)}>
              Add banner
            </Button>
          </div>

          {!isLoading && group.banners.length === 0 ? (
            <Text size="small" className="text-ui-fg-subtle">
              No banners. This section is hidden on the storefront.
            </Text>
          ) : null}

          {group.banners.map((banner) => (
            <div key={banner.id} className="bg-ui-bg-base border-ui-border-base flex flex-col gap-4 rounded-md border p-4 md:flex-row md:items-center">
              <BannerPreview url={banner.image_url} className="h-20 w-32 shrink-0" />
              <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex items-start justify-between gap-4">
                  <Text size="small" weight="plus">
                    {banner.title}
                  </Text>
                  <Text size="small" className={banner.is_active ? "text-ui-fg-interactive" : "text-ui-fg-subtle"}>
                    {banner.is_active ? "Active" : "Inactive"}
                  </Text>
                </div>
                <Text size="small" className="text-ui-fg-subtle">
                  {banner.locale ? LOCALES.find((locale) => locale.value === banner.locale)?.label : "All languages"} · Link: {banner.link_url} · Sort:{" "}
                  {banner.sort_order}
                </Text>
                <Text size="small" className="text-ui-fg-subtle">
                  {formatDateTime(banner.starts_at)} → {formatDateTime(banner.ends_at)}
                </Text>
              </div>
              <div className="flex items-center gap-2">
                <Button size="small" variant="secondary" onClick={() => openEdit(banner)}>
                  Edit
                </Button>
                <Button
                  size="small"
                  variant="danger"
                  onClick={() => deleteMutation.mutate(banner.id)}
                  isLoading={deleteMutation.isPending && deleteMutation.variables === banner.id}
                  disabled={deleteMutation.isPending}
                >
                  Delete
                </Button>
              </div>
            </div>
          ))}
        </section>
      ))}

      <FocusModal open={modalOpen} onOpenChange={(open) => (open ? setModalOpen(true) : closeModal())}>
        <FocusModal.Content>
          <div className="flex h-full flex-col overflow-hidden">
            <FocusModal.Header>
              <div className="flex items-center justify-end gap-x-2">
                <FocusModal.Close asChild>
                  <Button size="small" variant="secondary" disabled={saveMutation.isPending}>
                    Cancel
                  </Button>
                </FocusModal.Close>
                <Button
                  size="small"
                  onClick={() => saveMutation.mutate()}
                  isLoading={saveMutation.isPending}
                  disabled={saveMutation.isPending || !isBannerFormComplete(form)}
                >
                  Save
                </Button>
              </div>
            </FocusModal.Header>
            <FocusModal.Body className="flex-1 overflow-auto">
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-6">
                <Heading level="h2">{editingId ? "Edit banner" : "Create banner"}</Heading>
                <BannerFormFields form={form} onChange={(updater) => setForm((current) => updater(current))} />
              </div>
            </FocusModal.Body>
          </div>
        </FocusModal.Content>
      </FocusModal>
    </div>
  );
};

const SeoTab = () => {
  const queryClient = useQueryClient();
  const [locale, setLocale] = useState<LocaleOption>("en");
  const [heading, setHeading] = useState("");
  const [contentHtml, setContentHtml] = useState("");
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading } = useQuery<{ home_seo_blocks: HomeSeoBlock[] }>({
    queryKey: ["home-content-seo"],
    queryFn: () => sdk.client.fetch("/admin/home-content/seo"),
  });

  const current = data?.home_seo_blocks.find((block) => block.locale === locale);

  useEffect(() => {
    setHeading(current?.heading ?? "");
    setContentHtml(current?.content_html ?? "");
    setIsActive(current?.is_active ?? true);
  }, [current]);

  const saveMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/home-content/seo", {
        method: "POST",
        body: { locale, heading: heading.trim(), content_html: contentHtml, is_active: isActive },
      }),
    onSuccess: () => {
      toast.success("SEO text saved");
      queryClient.invalidateQueries({ queryKey: ["home-content-seo"] });
    },
    onError: () => toast.error("Failed to save SEO text"),
  });

  return (
    <div className="flex max-w-3xl flex-col gap-4 px-6 py-4">
      <Text size="small" className="text-ui-fg-subtle">
        Shown collapsed near the homepage footer. The heading is the page's main H1. Allowed HTML: h2, h3, p, ul, ol, li, a, strong, em, br.
      </Text>
      <div className="flex flex-col gap-2">
        <Label>Language</Label>
        <Select value={locale} onValueChange={(value) => setLocale(value as LocaleOption)}>
          <Select.Trigger>
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            {LOCALES.map((option) => (
              <Select.Item key={option.value} value={option.value}>
                {option.label}
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      </div>
      {isLoading ? (
        <Text size="small" className="text-ui-fg-subtle">
          Loading...
        </Text>
      ) : null}
      <div className="flex flex-col gap-2">
        <Label>Heading (H1)</Label>
        <Input value={heading} onChange={(e) => setHeading(e.target.value)} />
      </div>
      <div className="flex flex-col gap-2">
        <Label>Content (HTML)</Label>
        <Textarea rows={16} className="font-mono" value={contentHtml} onChange={(e) => setContentHtml(e.target.value)} />
      </div>
      <label className="flex items-center gap-2">
        <Checkbox checked={isActive} onCheckedChange={(checked) => setIsActive(checked === true)} />
        <Text size="small" weight="plus">
          Active
        </Text>
      </label>
      <div>
        <Button
          size="small"
          onClick={() => saveMutation.mutate()}
          isLoading={saveMutation.isPending}
          disabled={saveMutation.isPending || !heading.trim() || !contentHtml.trim()}
        >
          Save
        </Button>
      </div>
    </div>
  );
};

const HomeContentPage = () => {
  return (
    <>
      <Container className="p-0">
        <div className="flex flex-col gap-1 px-6 py-4">
          <Heading level="h2">Homepage</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Manage storefront homepage banners and the SEO text near the footer.
          </Text>
        </div>
        <Tabs defaultValue="banners">
          <Tabs.List className="px-6">
            <Tabs.Trigger value="banners">Banners</Tabs.Trigger>
            <Tabs.Trigger value="seo">SEO text</Tabs.Trigger>
          </Tabs.List>
          <Tabs.Content value="banners">
            <BannersTab />
          </Tabs.Content>
          <Tabs.Content value="seo">
            <SeoTab />
          </Tabs.Content>
        </Tabs>
      </Container>
      <Toaster />
    </>
  );
};

export const config = defineRouteConfig({
  label: "Homepage",
  icon: House,
});

export default HomeContentPage;
