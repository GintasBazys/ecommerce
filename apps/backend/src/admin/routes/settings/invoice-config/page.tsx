import { defineRouteConfig } from "@medusajs/admin-sdk";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Container, Heading, Input, Text, Textarea, Toaster, toast } from "@medusajs/ui";
import { useEffect, useRef, useState } from "react";
import { sdk } from "../../../lib/sdk";

type InvoiceConfig = {
  id: string;
  company_name: string;
  company_address: string;
  company_phone: string;
  company_email: string;
  company_logo?: string | null;
  notes?: string | null;
};

type InvoiceConfigResponse = {
  invoice_config: InvoiceConfig;
};

const emptyForm = {
  company_name: "",
  company_address: "",
  company_phone: "",
  company_email: "",
  company_logo: "",
  notes: "",
};

const InvoiceConfigPage = () => {
  const queryClient = useQueryClient();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState(emptyForm);

  const { data, isLoading } = useQuery<InvoiceConfigResponse>({
    queryKey: ["invoice-config"],
    queryFn: () => sdk.client.fetch("/admin/invoice-config"),
  });

  useEffect(() => {
    if (!data?.invoice_config) {
      return;
    }

    setForm({
      company_name: data.invoice_config.company_name || "",
      company_address: data.invoice_config.company_address || "",
      company_phone: data.invoice_config.company_phone || "",
      company_email: data.invoice_config.company_email || "",
      company_logo: data.invoice_config.company_logo || "",
      notes: data.invoice_config.notes || "",
    });
  }, [data]);

  const updateMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/invoice-config", {
        method: "POST",
        body: {
          company_name: form.company_name.trim(),
          company_address: form.company_address.trim(),
          company_phone: form.company_phone.trim(),
          company_email: form.company_email.trim(),
          company_logo: form.company_logo.trim() || null,
          notes: form.notes.trim() || null,
        },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["invoice-config"] });
      toast.success("Invoice configuration saved");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to save invoice configuration");
    },
  });

  const uploadLogoMutation = useMutation({
    mutationFn: async (file: File) => {
      const { files } = await sdk.admin.upload.create({ files: [file] });
      const uploadedFile = files?.[0];

      if (!uploadedFile?.url) {
        throw new Error("Upload completed but no logo URL was returned");
      }

      return uploadedFile.url;
    },
    onSuccess: (url) => {
      setForm((prev) => ({ ...prev, company_logo: url }));
      toast.success("Logo uploaded");
    },
    onError: (error) => {
      toast.error(error instanceof Error ? error.message : "Failed to upload logo");
    },
  });

  const setField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleLogoSelect = (files: FileList | null) => {
    const file = files?.[0];

    if (!file) {
      return;
    }

    uploadLogoMutation.mutate(file);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Invoice Config</Heading>
          <Text size="small" leading="compact" className="text-ui-fg-subtle">
            Company details printed on new invoices. Invoices already issued keep the details they were issued with.
          </Text>
        </div>
        <Button
          size="small"
          onClick={() => updateMutation.mutate()}
          isLoading={updateMutation.isPending}
          disabled={isLoading || updateMutation.isPending || uploadLogoMutation.isPending}
        >
          Save
        </Button>
      </div>

      <div className="grid gap-4 px-6 py-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">Company name</Text>
          <Input value={form.company_name} onChange={(event) => setField("company_name", event.target.value)} disabled={isLoading} />
        </div>
        <div className="flex flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">Company email</Text>
          <Input value={form.company_email} onChange={(event) => setField("company_email", event.target.value)} disabled={isLoading} />
        </div>
        <div className="flex flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">Company phone</Text>
          <Input value={form.company_phone} onChange={(event) => setField("company_phone", event.target.value)} disabled={isLoading} />
        </div>
        <div className="flex flex-col gap-2">
          <Text size="small" leading="compact" weight="plus">Company logo</Text>
          <input ref={fileInputRef} type="file" accept="image/png,image/jpeg" hidden onChange={(event) => handleLogoSelect(event.target.files)} />
          <div className="flex items-center gap-2">
            <Button
              size="small"
              variant="secondary"
              type="button"
              onClick={() => fileInputRef.current?.click()}
              isLoading={uploadLogoMutation.isPending}
              disabled={uploadLogoMutation.isPending || isLoading}
            >
              Upload logo
            </Button>
            {form.company_logo ? (
              <Button size="small" variant="secondary" type="button" onClick={() => setField("company_logo", "")}>
                Remove
              </Button>
            ) : null}
          </div>
          {form.company_logo ? (
            <img src={form.company_logo} alt="Company logo" className="border-ui-border-base h-20 w-20 rounded-md border object-contain" />
          ) : (
            <Text size="small" leading="compact" className="text-ui-fg-subtle">No logo uploaded. Use a PNG or JPEG under 1 MB.</Text>
          )}
        </div>
        <div className="flex flex-col gap-2 md:col-span-2">
          <Text size="small" leading="compact" weight="plus">Company address</Text>
          <Textarea value={form.company_address} onChange={(event) => setField("company_address", event.target.value)} disabled={isLoading} />
        </div>
        <div className="flex flex-col gap-2 md:col-span-2">
          <Text size="small" leading="compact" weight="plus">Invoice notes</Text>
          <Textarea value={form.notes} onChange={(event) => setField("notes", event.target.value)} disabled={isLoading} />
        </div>
      </div>
      <Toaster />
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Invoice Config",
});

export default InvoiceConfigPage;
