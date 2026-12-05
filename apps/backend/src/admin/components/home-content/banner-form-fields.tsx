import { Checkbox, Input, Label, Select, Text, Textarea } from "@medusajs/ui";
import { ImageField } from "./banner-image";
import type { BannerFormState } from "./banner-form";
import { LOCALES, PLACEMENTS, type Placement } from "./types";

type BannerFormFieldsProps = {
  form: BannerFormState;
  onFieldChange: <K extends keyof BannerFormState>(field: K, value: BannerFormState[K]) => void;
};

export const BannerFormFields = ({ form, onFieldChange }: BannerFormFieldsProps) => {
  const placementHint = PLACEMENTS.find((placement) => placement.value === form.placement)?.hint ?? "";

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Placement</Label>
          <Select value={form.placement} onValueChange={(value) => onFieldChange("placement", value as Placement)}>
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
            onValueChange={(value) => onFieldChange("locale", value as BannerFormState["locale"])}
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
        <Input value={form.title} onChange={(e) => onFieldChange("title", e.target.value)} />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Subtitle (Optional)</Label>
        <Textarea rows={2} value={form.subtitle} onChange={(e) => onFieldChange("subtitle", e.target.value)} />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Image alt text</Label>
        <Input
          placeholder="Describe what the image shows"
          value={form.alt_text}
          onChange={(e) => onFieldChange("alt_text", e.target.value)}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Link</Label>
        <Input
          placeholder="/special-offers or https://..."
          value={form.link_url}
          onChange={(e) => onFieldChange("link_url", e.target.value)}
        />
        <Text size="small" className="text-ui-fg-subtle">
          Storefront paths are opened in the shopper's language automatically.
        </Text>
      </div>

      <ImageField label="Image" hint={placementHint} value={form.image} onChange={(image) => onFieldChange("image", image)} />

      {form.placement === "hero" ? (
        <ImageField
          label="Mobile image"
          hint="Shown on small screens instead of the main image."
          optional
          value={form.mobile_image}
          onChange={(mobile_image) => onFieldChange("mobile_image", mobile_image)}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Starts at</Label>
          <Input type="datetime-local" value={form.starts_at} onChange={(e) => onFieldChange("starts_at", e.target.value)} />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Ends at</Label>
          <Input type="datetime-local" value={form.ends_at} onChange={(e) => onFieldChange("ends_at", e.target.value)} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Sort order</Label>
          <Input type="number" value={form.sort_order} onChange={(e) => onFieldChange("sort_order", e.target.value)} />
        </div>
        <div className="flex items-end">
          <label className="flex items-center gap-2">
            <Checkbox
              checked={form.is_active}
              onCheckedChange={(checked) => onFieldChange("is_active", checked === true)}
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
