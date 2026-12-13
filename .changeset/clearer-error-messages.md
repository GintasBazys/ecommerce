---
"@ecommerce/storefront": patch
---

Show shoppers clear error messages. API routes now send only customer-facing copy and log internal details, and known Medusa refusals (out of stock, invalid promo code, gift card problems, declined payment, an order already being placed) become plain explanations. Pages read errors through one shared helper, show a connection message when the store can't be reached, and no longer show internal or link-supplied text, including on the social sign-in page. A refused checkout payment now explains why and keeps the cart.
