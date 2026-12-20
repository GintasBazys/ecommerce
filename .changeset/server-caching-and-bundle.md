---
"@ecommerce/storefront": patch
"@ecommerce/backend": patch
---

Cache public Medusa data on the storefront server for a minute, send product cards only what they show (the home page's data drops from about 167 KB to 57 KB), look up localized handles only for records that have one, ship a smaller Sentry script, make the report-only Trusted Types rule opt-in (`NUXT_CSP_TRUSTED_TYPES`), and link subcategory pages back to their parent category.
