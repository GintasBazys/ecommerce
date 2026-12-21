---
"@ecommerce/storefront": patch
---

Product card rows, the home hero and the product gallery swipe more smoothly on phones: the track follows the finger once per frame without a jump at the start, moves on its own compositing layer, and a fast flick moves further than a slow drag of the same length. Mouse drags are more reliable too: a drag that starts slightly downward still moves the row, and a drag the browser cancels settles on the nearest card instead of snapping back. The notification's countdown edge no longer flickers on iOS. The mobile menu now opens from the top of the screen instead of below the header.
