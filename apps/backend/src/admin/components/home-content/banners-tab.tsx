import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Button, FocusModal, Heading, Text, toast } from "@medusajs/ui";
import { sdk } from "../../lib/sdk";
import { BannerFormFields } from "./banner-form-fields";
import { BannerPreview } from "./banner-image";
import { type BannerFormState, buildBannerPayload, emptyBannerForm, getFormStateFromBanner, isBannerFormComplete } from "./banner-form";
import { HomeBanner, LOCALES, PLACEMENTS, Placement } from "./types";

const formatDateTime = (value?: string | null) => (value ? new Date(value).toLocaleString() : "Not scheduled");

export const BannersTab = () => {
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
    // Field rules such as the link format live in the API validator; show its message.
    onError: (error) => toast.error(error.message || "Failed to save banner"),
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
                <BannerFormFields form={form} onFieldChange={(field, value) => setForm((current) => ({ ...current, [field]: value }))} />
              </div>
            </FocusModal.Body>
          </div>
        </FocusModal.Content>
      </FocusModal>
    </div>
  );
};
