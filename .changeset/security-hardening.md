---
"@ecommerce/backend": patch
"@ecommerce/storefront": patch
---

Restock requests can only reach Medusa through the storefront (Turnstile), admin blog and review routes validate their input in middleware, and storefront routes check record ids before putting them in a Medusa path.
