import fs from "node:fs/promises"
import os from "node:os"
import path from "node:path"

import PrivateNameLocalFileService from "../service"

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}"

describe("local file provider", () => {
  let dir: string
  let service: PrivateNameLocalFileService

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), "file-local-"))
    service = new PrivateNameLocalFileService({}, {
      upload_dir: dir,
      private_upload_dir: dir,
      backend_url: "https://api.example.com/static",
    })
  })

  afterEach(() => fs.rm(dir, { recursive: true, force: true }))

  it("puts a random id in the name of a streamed private file, which stays readable and deletable", async () => {
    const { writeStream, promise, fileKey } = await service.getUploadStream({
      filename: "1700000000000-order-exports.csv",
      mimeType: "text/csv",
      access: "private",
    })
    writeStream.end("id,email")
    await promise

    expect(fileKey).toMatch(new RegExp(`^private-\\d+-${UUID}-1700000000000-order-exports\\.csv$`))
    await expect(service.getPresignedDownloadUrl({ fileKey } as never)).resolves.toBe(`https://api.example.com/static/${fileKey}`)
    expect((await service.getAsBuffer({ fileKey } as never)).toString()).toBe("id,email")

    await service.delete({ fileKey } as never)
    await expect(fs.readdir(dir)).resolves.toEqual([])
  })

  it.each([["private" as const], [undefined]])("puts a random id in the name of an upload with access %s", async (access) => {
    const { key } = await service.upload({ filename: "imports/products.csv", mimeType: "text/csv", content: "id", access })

    expect(key).toMatch(new RegExp(`^imports/private-\\d+-${UUID}-products\\.csv$`))
  })

  it("leaves the name of a public upload alone", async () => {
    const { key } = await service.upload({ filename: "shirt.png", mimeType: "image/png", content: "aGk=", access: "public" })

    expect(key).toMatch(/^\d+-shirt\.png$/)
  })
})
