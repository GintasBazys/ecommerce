import { defineConfig, globalIgnores } from "eslint/config"
import medusa from "@medusajs/eslint-plugin"

export default defineConfig([
  // `medusa develop`/`build` lint "."; skip generated output and local file
  // storage, which otherwise makes the first lint crawl minified admin bundles.
  globalIgnores([".medusa/", "public/", "static/", "uploads/", "dist/", "build/", "coverage/"]),
  ...medusa.configs.recommended,
])
