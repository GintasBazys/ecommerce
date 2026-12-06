---
"@ecommerce/storefront": minor
"@ecommerce/backend": minor
---

Remove the custom translation and localized-route system. The storefront is English-only with plain Nuxt routes: the Lithuanian route slugs, locale cookie and middleware, language switcher, hreflang links and message files are gone, and old `/lt/**` URLs redirect home. The backend drops the locale field from blog posts, blog categories, homepage banners and the homepage SEO block (now a single block), along with the admin locale pickers and Lithuanian seed data.
