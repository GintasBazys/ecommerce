---
"@ecommerce/backend": patch
"@ecommerce/storefront": patch
---

Social sign-in only completes in the browser that started it, and customer accounts need a login with a matching email, so Facebook profiles that share no email are refused. The storefront API refuses changes sent from other sites, including sign-in, and links can no longer sign a shopper out or empty their cart. Admin exports get unguessable file names and are no longer cached by browsers or CDNs.
