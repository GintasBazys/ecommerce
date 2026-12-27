import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError, Modules } from "@medusajs/framework/utils"
import { detectFileType } from "./file-type"

// Every new invoice stores its own copy of the logo.
const MAX_LOGO_BYTES = 1024 * 1024

const invalidLogo = (message: string) => new MedusaError(MedusaError.Types.INVALID_DATA, message)

// The storage key of a file uploaded to the shop: what follows /static/ in its address (medusa-config.ts).
// The host is ignored, since only the shop's own storage is ever read.
export function uploadedFileKey(url: string): string | null {
  try {
    const { pathname } = new URL(url, "http://shop.invalid")
    return pathname.startsWith("/static/") ? decodeURIComponent(pathname.slice("/static/".length)) || null : null
  } catch {
    return null
  }
}

/** The uploaded logo as a data URL for the invoice PDF. Throws a message for the admin when it can't be used. */
export async function readInvoiceLogo(container: MedusaContainer, url: string): Promise<string> {
  const key = uploadedFileKey(url)
  if (!key) {
    throw invalidLogo("The logo must be a file uploaded to this shop")
  }

  let content: Buffer
  try {
    content = await container.resolve(Modules.FILE).getAsBuffer(key)
  } catch {
    throw invalidLogo("The logo file could not be found. Upload it again")
  }

  const type = detectFileType(content)
  if (type !== "image/png" && type !== "image/jpeg") {
    throw invalidLogo("The logo must be a PNG or JPEG image")
  }
  if (content.length > MAX_LOGO_BYTES) {
    throw invalidLogo("The logo must be smaller than 1 MB")
  }

  return `data:${type};base64,${content.toString("base64")}`
}
