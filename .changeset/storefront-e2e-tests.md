---
"@ecommerce/storefront": patch
---

Add Playwright end-to-end tests for the catalog, search, cart, guest checkout and account access (`pnpm test:e2e`). Adding to the cart right after a page loads now waits for the cart to load instead of failing with "Cart is not ready yet".
