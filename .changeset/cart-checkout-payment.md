---
"@ecommerce/backend": minor
"@ecommerce/storefront": minor
---

Fix cart, checkout and payment failures: an entered delivery address keeps its country, a paid order can always be completed and its cart is never swapped for one to pay again, a temporary error no longer empties the cart, Stripe webhooks are accepted (new required `STRIPE_WEBHOOK_SECRET`), and shoppers who pay at their bank come back to a page that places their order.
