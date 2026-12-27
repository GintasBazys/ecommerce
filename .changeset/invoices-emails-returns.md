---
"@ecommerce/storefront": minor
"@ecommerce/backend": minor
---

Fix invoices, emails, refunds and returns. An order has one invoice that never changes, its amounts add up, and it is laid out as designed again. Failed emails are reported and sent again, and refund, cancellation and return emails show the right amounts. Orders with a used gift card can't be cancelled, and unused cards stop working when their order is cancelled. Return labels are stored privately, and a return can't be cancelled by the customer once its label is sent. Dates are in the shop's time zone. Order pages show amounts with tax included, as checkout does. The account's order lists keep showing what an order was placed for after a refund. The cart and checkout summaries add up when shipping is discounted. Canceling an order gives back the gift card and store credit it was paid with, and the cancellation email says so, as well as what is still to be refunded when the payment provider refused the refund.
