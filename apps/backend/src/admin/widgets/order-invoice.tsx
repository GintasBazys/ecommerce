import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types";
import { Button, Container, Heading, Text, toast } from "@medusajs/ui";
import { useState } from "react";
import { sdk } from "../lib/sdk";

const OrderInvoiceWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const [isDownloading, setIsDownloading] = useState(false);

  const downloadInvoice = async () => {
    setIsDownloading(true);

    try {
      const response = await sdk.client.fetch<Response>(`/admin/orders/${order.id}/invoices`, {
        method: "GET",
        headers: {
          accept: "application/pdf",
        },
      });
      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const anchor = document.createElement("a");

      anchor.href = url;
      anchor.download = `invoice-${order.id}.pdf`;
      document.body.appendChild(anchor);
      anchor.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(anchor);
      toast.success("Invoice downloaded");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Failed to download invoice");
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Invoice</Heading>
        <Text size="small" leading="compact" className="text-ui-fg-subtle">
          Generate and download an invoice for this order.
        </Text>
      </div>
      <div className="flex justify-end px-6 py-4">
        <Button size="small" variant="secondary" onClick={downloadInvoice} isLoading={isDownloading} disabled={isDownloading}>
          Download invoice
        </Button>
      </div>
    </Container>
  );
};

export const config = defineWidgetConfig({
  zone: "order.details.side.before",
});

export default OrderInvoiceWidget;
