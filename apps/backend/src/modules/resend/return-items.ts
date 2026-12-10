import type { ReturnEmailItem } from "../../lib/return-email"

// The line under each item in the return emails (see ItemRow.detail).

// Requested, label and declined emails, e.g. "Qty 1 • Wrong size or fit".
export const describeRequestedItem = (item: ReturnEmailItem) => [`Qty ${item.quantity}`, item.reason].filter(Boolean).join(" • ")

// Received email, e.g. "Received 2 of 2 • 1 arrived damaged".
export function describeReceivedItem(item: ReturnEmailItem): string {
  const received = `Received ${item.received_quantity} of ${item.quantity}`
  return item.damaged_quantity > 0 ? `${received} • ${item.damaged_quantity} arrived damaged` : received
}
