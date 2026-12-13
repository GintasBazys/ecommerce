---
"@ecommerce/storefront": patch
---

Show shoppers clear error messages. API routes now send only customer-facing copy, and known Medusa refusals are turned into plain explanations: out of stock, invalid promo code, gift card problems, and declined payment. The pages read errors in one shared way, show a connection message when the store can't be reached, and no longer show internal text such as "Medusa is unavailable". A refused checkout now explains why and keeps the cart.
