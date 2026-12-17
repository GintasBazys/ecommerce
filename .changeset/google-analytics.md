---
"@ecommerce/backend": minor
"@ecommerce/storefront": minor
---

Replace PostHog with Google Analytics 4. The storefront loads gtag.js only after the shopper accepts analytics cookies, sends page views and the shop's ecommerce events (add and remove from cart, begin checkout, purchase, sign-up, login), and stops and deletes GA's cookies when the shopper declines later. The backend no longer loads the PostHog analytics module.
