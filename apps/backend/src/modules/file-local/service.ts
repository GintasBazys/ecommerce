import { randomUUID } from "node:crypto"
import path from "node:path"

import type { FileTypes } from "@medusajs/framework/types"
import { LocalFileService } from "@medusajs/medusa/file-local"

// Medusa's local provider keeps private files (order, customer and product exports) in the same public folder as
// uploads, under a name made only of timestamps. A random id in the name makes the link, which only admins get,
// the one way to reach the file. Like Medusa's provider, anything not marked public counts as private.
const withUnguessableName = <T extends { filename: string; access?: string }>(file: T): T => {
  if (!file?.filename || file.access === "public") {
    return file
  }

  const { dir, base } = path.parse(file.filename)
  return { ...file, filename: path.join(dir, `${randomUUID()}-${base}`) }
}

export default class PrivateNameLocalFileService extends LocalFileService {
  async upload(file: FileTypes.ProviderUploadFileDTO) {
    return super.upload(withUnguessableName(file))
  }

  async getUploadStream(file: FileTypes.ProviderUploadStreamDTO) {
    return super.getUploadStream(withUnguessableName(file))
  }
}
