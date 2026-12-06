import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Button, Checkbox, Input, Label, Text, Textarea, toast } from "@medusajs/ui";
import { sdk } from "../../lib/sdk";
import { HomeSeoBlock } from "./types";

export const SeoTab = () => {
  const queryClient = useQueryClient();
  const [heading, setHeading] = useState("");
  const [contentHtml, setContentHtml] = useState("");
  const [isActive, setIsActive] = useState(true);

  const { data, isLoading } = useQuery<{ home_seo_block: HomeSeoBlock | null }>({
    queryKey: ["home-content-seo"],
    queryFn: () => sdk.client.fetch("/admin/home-content/seo"),
  });

  const current = data?.home_seo_block;

  useEffect(() => {
    setHeading(current?.heading ?? "");
    setContentHtml(current?.content_html ?? "");
    setIsActive(current?.is_active ?? true);
  }, [current]);

  const saveMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/home-content/seo", {
        method: "POST",
        body: { heading: heading.trim(), content_html: contentHtml, is_active: isActive },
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
