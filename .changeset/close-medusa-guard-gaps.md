---
"@ecommerce/backend": patch
"@ecommerce/storefront": patch
---

Storefront routes can no longer be steered to another Medusa route, order transfers and every form of the customer email and password routes only answer the storefront, the admin login only accepts admins' and invited people's emails, and store listings show only published products from the shop's sales channels. The unused `/store/products/price-sort` route is removed.
