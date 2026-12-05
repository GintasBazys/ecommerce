import { useState } from "react";
import { Button, Label, Text, toast } from "@medusajs/ui";
import { sdk } from "../../lib/sdk";
import type { UploadedImage } from "./types";

// Relative URLs are static storefront assets (for example seeded banners), which the admin cannot load.
const isStorefrontAsset = (url: string) => url.startsWith("/");

export const BannerPreview = ({ url, className }: { url: string; className: string }) =>
  isStorefrontAsset(url) ? (
    <div className={`bg-ui-bg-subtle text-ui-fg-subtle txt-compact-xsmall flex items-center justify-center rounded-md p-2 text-center ${className}`}>
      Storefront asset
      <br />
      {url.split("/").pop()}
    </div>
  ) : (
    <img src={url} alt="" className={`rounded-md object-cover ${className}`} />
  );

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

export const ImageField = ({ label, hint, value, onChange, optional = false }: ImageFieldProps) => {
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
