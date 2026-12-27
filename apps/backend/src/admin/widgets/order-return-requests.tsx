import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Heading, Text, Textarea, toast } from "@medusajs/ui"
import { useCallback, useEffect, useRef, useState } from "react"
import { sdk } from "../lib/sdk"

// Customer return requests on this order. Medusa's own order page shows them and receives the items;
// this widget adds the steps before that: email the return label, or decline with a reason. Both email
// the customer (src/workflows/review-return.ts). Once the parcel arrives, staff receive the items and
// refund the outstanding amount with Medusa's own order page.

type ReturnRow = {
  id: string
  display_id?: number | null
  status: string
  requested_at?: string | null
  metadata?: Record<string, unknown> | null
  items?: { id: string; quantity: number }[]
}

const text = (metadata: ReturnRow["metadata"], key: string) =>
  typeof metadata?.[key] === "string" ? (metadata[key] as string) : null

const toBase64 = (file: File) =>
  new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    // A data URL: the content follows the comma.
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "")
    reader.onerror = () => reject(new Error("The file could not be read"))
    reader.readAsDataURL(file)
  })

const formatDate = (iso: string | null | undefined) => (iso ? new Date(iso).toLocaleDateString() : "")

function ReturnRequestRow({ row, onChanged }: { row: ReturnRow; onChanged: () => void }) {
  const [busy, setBusy] = useState(false)
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)
  const labelSentAt = text(row.metadata, "label_sent_at")
  const items = (row.items ?? []).reduce((sum, item) => sum + Number(item.quantity), 0)

  const run = async (action: () => Promise<{ emailed: boolean }>, success: string) => {
    setBusy(true)
    try {
      const { emailed } = await action()
      if (emailed) {
        toast.success(success)
      } else {
        toast.warning("Saved, but no email was sent to the customer. Failed emails are usually sent again automatically, unless the order has no email address.")
      }
      onChanged()
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong")
    } finally {
      setBusy(false)
    }
  }

  const sendLabel = (file: File) =>
    run(async () => {
      const content = await toBase64(file)
      return await sdk.client.fetch<{ emailed: boolean }>(`/admin/return-requests/${row.id}/label`, { method: "POST", body: { content } })
    }, "Return label emailed to the customer")

  const decline = () =>
    run(async () => {
      const result = await sdk.client.fetch<{ emailed: boolean }>(`/admin/return-requests/${row.id}/decline`, { method: "POST", body: { reason } })
      setDeclining(false)
      return result
    }, "Return declined and the customer told why")

  return (
    <div className="flex flex-col gap-3 px-6 py-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <Text size="small" weight="plus">
            Return #{row.display_id ?? row.id} · {items} {items === 1 ? "item" : "items"}
          </Text>
          <Text size="small" className="text-ui-fg-subtle">
            Requested {formatDate(row.requested_at)}
            {labelSentAt ? ` · label sent ${formatDate(labelSentAt)}, ship by ${formatDate(text(row.metadata, "ship_by"))}` : ""}
          </Text>
        </div>
        <Badge size="2xsmall" color={labelSentAt ? "blue" : "orange"}>
          {labelSentAt ? "Awaiting parcel" : "Needs review"}
        </Badge>
      </div>

      {declining ? (
        <div className="flex flex-col gap-2">
          <Textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Reason the customer will see, e.g. the item is final sale"
            maxLength={500}
          />
          <div className="flex justify-end gap-2">
            <Button size="small" variant="secondary" onClick={() => setDeclining(false)} disabled={busy}>
              Back
            </Button>
            <Button size="small" variant="danger" onClick={decline} isLoading={busy} disabled={busy || !reason.trim()}>
              Decline and email customer
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="small" variant="secondary" onClick={() => setDeclining(true)} disabled={busy}>
            Decline
          </Button>
          <input
            ref={fileInput}
            type="file"
            accept="application/pdf,image/png,image/jpeg"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0]
              event.target.value = ""
              if (file) {
                void sendLabel(file)
              }
            }}
          />
          <Button size="small" variant="primary" onClick={() => fileInput.current?.click()} isLoading={busy} disabled={busy}>
            {labelSentAt ? "Send a new label" : "Upload label and email customer"}
          </Button>
        </div>
      )}
    </div>
  )
}

const OrderReturnRequestsWidget = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const [rows, setRows] = useState<ReturnRow[]>([])

  const load = useCallback(async () => {
    try {
      const { returns } = await sdk.client.fetch<{ returns: ReturnRow[] }>("/admin/returns", {
        query: { order_id: order.id, status: "requested", fields: "id,display_id,status,requested_at,metadata,items.id,items.quantity" },
      })
      setRows(returns)
    } catch {
      setRows([])
    }
  }, [order.id])

  useEffect(() => {
    void load()
  }, [load])

  if (!rows.length) {
    return null
  }

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Return requests</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Email the return label to approve, or decline with a reason. Receive the items in the order summary when the
          parcel arrives, then refund the outstanding amount from the payment.
        </Text>
      </div>
      {rows.map((row) => (
        <ReturnRequestRow key={row.id} row={row} onChanged={load} />
      ))}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "order.details.before",
})

export default OrderReturnRequestsWidget
