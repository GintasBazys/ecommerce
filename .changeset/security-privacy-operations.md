---
"@ecommerce/storefront": minor
"@ecommerce/backend": minor
---

Improve security, privacy and operations. Google Analytics no longer receives password reset tokens, emails or other secrets from page addresses, and its cookies are removed when a shopper has not agreed to them. The admin login, registration and password reset allow a limited number of attempts. The storefront gives up on a Medusa request that hangs, and never serves public data more than 5 minutes out of date. Its image optimizer can't be made to call the shop itself, and builds contain no source maps. Google and Facebook sign-in, and their buttons, are only there when configured and never for the admin, and Facebook access tokens are no longer stored. Announcement and home page links are checked, and blog and SEO texts cleaned, in every language. A database connection with `DATABASE_SSL=true` checks the server's certificate; set `DATABASE_SSL_CA` when the provider uses its own CA. Deploys dump the database first and restore the previous configuration when they fail, backups on the Storage Box survive a rebuilt server, and the query cache has its own Redis.
