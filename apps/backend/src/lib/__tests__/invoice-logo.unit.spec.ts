import type { MedusaContainer } from "@medusajs/framework/types"
import { PostAdminReturnLabelSchema } from "../../api/admin/return-requests/validators"
import { detectFileType } from "../file-type"
import { loadInvoiceLogo, uploadedFileKey } from "../invoice-logo"

// 1x1 images that the PDF library can draw.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=", "base64")
const JPEG = Buffer.from("ffd8ffe000104a46494600010100000100010000ffc0000b080001000101011100ffd9", "hex")
const PDF = Buffer.from("%PDF-1.7\n")
const WEBP = Buffer.from("RIFF\0\0\0\0WEBPVP8 ")

function containerWith(getAsBuffer: jest.Mock) {
  return { resolve: () => ({ getAsBuffer }) } as unknown as MedusaContainer
}

describe("detectFileType", () => {
  it("goes by the content", () => {
    expect([PNG, JPEG, PDF, WEBP, Buffer.from("<svg/>"), Buffer.alloc(0)].map(detectFileType)).toEqual([
      "image/png",
      "image/jpeg",
      "application/pdf",
      null,
      null,
      null,
    ])
  })
})

describe("invoice logo", () => {
  it("finds the key of an uploaded file, whatever address the shop had then", () => {
    expect(uploadedFileKey("http://localhost:9000/static/1-logo.png")).toBe("1-logo.png")
    expect(uploadedFileKey("/static/my%20logo.png")).toBe("my logo.png")
    for (const other of ["https://example.com/logo.png", "http://169.254.169.254/latest", "/static/", "file:///etc/passwd", "/static/%zz"]) {
      expect(uploadedFileKey(other)).toBeNull()
    }
  })

  it("reads PNG and JPEG files from the shop's storage", async () => {
    const getAsBuffer = jest.fn().mockResolvedValueOnce(PNG).mockResolvedValueOnce(JPEG)
    const container = containerWith(getAsBuffer)

    await expect(loadInvoiceLogo(container, "/static/a.png")).resolves.toBe(`data:image/png;base64,${PNG.toString("base64")}`)
    await expect(loadInvoiceLogo(container, "/static/b.png")).resolves.toBe(`data:image/jpeg;base64,${JPEG.toString("base64")}`)
    expect(getAsBuffer.mock.calls).toEqual([["a.png"], ["b.png"]])
  })

  it("explains why a logo can't be used, and never fetches other addresses", async () => {
    const fetchSpy = jest.spyOn(globalThis, "fetch")
    const getAsBuffer = jest.fn()
    const read = (url = "/static/logo") => loadInvoiceLogo(containerWith(getAsBuffer), url)

    await expect(read("http://10.0.0.1/logo.png")).rejects.toThrow("uploaded to this shop")
    expect(getAsBuffer).not.toHaveBeenCalled()
    getAsBuffer.mockResolvedValueOnce(WEBP)
    await expect(read()).rejects.toThrow("PNG or JPEG")
    getAsBuffer.mockResolvedValueOnce(Buffer.concat([PNG, Buffer.alloc(1024 * 1024)]))
    await expect(read()).rejects.toThrow("smaller than 1 MB")
    // It starts as a PNG and is damaged after that.
    getAsBuffer.mockResolvedValueOnce(PNG.subarray(0, 12))
    await expect(read()).rejects.toThrow("damaged")
    getAsBuffer.mockRejectedValueOnce(new Error("ENOENT"))
    await expect(read()).rejects.toThrow("could not be found")
    expect(fetchSpy).not.toHaveBeenCalled()
    fetchSpy.mockRestore()
  })
})

describe("return label upload", () => {
  const errorFor = (content: Buffer) => PostAdminReturnLabelSchema.safeParse({ content: content.toString("base64") }).error?.issues[0]?.message

  it("accepts PDF, PNG and JPEG files up to 5 MB", () => {
    expect([PDF, PNG, JPEG].map(errorFor)).toEqual([undefined, undefined, undefined])
    expect(errorFor(WEBP)).toContain("PDF, PNG or JPEG")
    expect(errorFor(Buffer.concat([PDF, Buffer.alloc(5 * 1024 * 1024)]))).toContain("smaller than 5 MB")
  })
})
