---
"@ecommerce/backend": patch
"@ecommerce/storefront": patch
---

The backend can report errors to Sentry (`SENTRY_DSN`), without customer data. Storefront error reports no longer include page queries, which held the shopper's email address on the password reset page. `/api/health` tells whether the storefront reaches Medusa, and a deploy that fails this check is rolled back.
