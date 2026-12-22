---
"@ecommerce/backend": patch
"@ecommerce/storefront": patch
---

Harden the product review routes: public reviews return only their public fields, the review list has a maximum page size, and the unused `GET /store/reviews` route is removed.
