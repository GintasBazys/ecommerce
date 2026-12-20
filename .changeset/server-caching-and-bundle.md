---
"@ecommerce/storefront": patch
"@ecommerce/backend": patch
---

Cache public Medusa data on the storefront server for a minute, look up localized handles only for records that have one, ship a smaller Sentry script, and make the report-only Trusted Types rule opt-in (`NUXT_CSP_TRUSTED_TYPES`).
