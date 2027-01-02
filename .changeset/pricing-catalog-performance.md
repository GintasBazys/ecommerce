---
"@ecommerce/storefront": minor
"@ecommerce/backend": minor
---

Fix prices, the catalog and its performance. The crossed-out price and the price given to search engines include VAT, like the price shoppers pay. A new shop seeded with the demo catalog has VAT-inclusive euro prices; existing shops keep their setting. Category pages, bestsellers and special offers use the prices of a signed-in customer's group. Bestsellers no longer count edited orders several times, and leave out returned items. Discount percentages are no longer 1% too low. A product page opens on the variant its card showed, answers 503 instead of "not found" when the product can't be loaded, and gives search engines the full review count. Recently viewed products and the wishlist load with one request, and the wishlist has pages. A wishlist that can't be loaded offers a retry instead of looking empty. Products, categories and blog pages can't take a URL handle that another one uses in Lithuanian. Store listings have a maximum page size, and the product gallery downloads each image once.
