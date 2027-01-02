# @ecommerce/storefront

## 1.8.0

### Minor Changes

- c7ccbaa: Rework the categories menu. It lists the categories on the left and the subcategories of the active one, with pictures, on the right. The panel keeps one size, and it switches only when the pointer rests on a category, so it no longer flickers or jumps. Subcategories can be reached by keyboard and touch. In the mobile menu, subcategories open under their category, and a long list starts collapsed.
- dfd27d0: Fix invoices, emails, refunds and returns. An order has one invoice that never changes, its amounts add up, and it is laid out as designed again. Failed emails are reported and sent again, and refund, cancellation and return emails show the right amounts. Orders with a used gift card can't be cancelled, and unused cards stop working when their order is cancelled. Return labels are stored privately, and a return can't be cancelled by the customer once its label is sent. Dates are in the shop's time zone. Order pages show amounts with tax included, as checkout does. The account's order lists keep showing what an order was placed for after a refund. The cart and checkout summaries add up when shipping is discounted. Canceling an order gives back the gift card and store credit it was paid with, and the cancellation email says so, as well as what is still to be refunded when the payment provider refused the refund.
- 37466fa: Improve security, privacy and operations. Google Analytics no longer receives password reset tokens, emails or other secrets from page addresses, and its cookies are removed when a shopper has not agreed to them. The admin login, registration and password reset allow a limited number of attempts. The storefront gives up on a Medusa request that hangs, and never serves public data more than 5 minutes out of date. Its image optimizer can't be made to call the shop itself, and builds contain no source maps. Google and Facebook sign-in, and their buttons, are only there when configured and never for the admin, and Facebook access tokens are no longer stored. Announcement and home page links are checked, and blog and SEO texts cleaned, in every language. A database connection with `DATABASE_SSL=true` checks the server's certificate; set `DATABASE_SSL_CA` when the provider uses its own CA. Deploys dump the database first and restore the previous configuration when they fail, backups on the Storage Box survive a rebuilt server, and the query cache has its own Redis.

## 1.7.0

### Minor Changes

- 5431d8c: Fix cart, checkout and payment failures: an entered delivery address keeps its country, a paid order can always be completed and its cart is never swapped for one to pay again, a temporary error no longer empties the cart, Stripe webhooks are accepted (new required `STRIPE_WEBHOOK_SECRET`), and shoppers who pay at their bank come back to a page that places their order.

### Patch Changes

- 8daf22b: The backend can report errors to Sentry (`SENTRY_DSN`), without customer data. Storefront error reports no longer include page queries, which held the shopper's email address on the password reset page. `/api/health` tells whether the storefront reaches Medusa, and a deploy that fails this check is rolled back.
- 3b61952: Social sign-in only completes in the browser that started it, and customer accounts need a login with a matching email, so Facebook profiles that share no email are refused. The storefront API refuses changes sent from other sites, including sign-in, and links can no longer sign a shopper out or empty their cart. Admin exports get unguessable file names and are no longer cached by browsers or CDNs.

## 1.6.2

### Patch Changes

- 99b5a6b: Storefront routes can no longer be steered to another Medusa route, order transfers and every form of the customer email and password routes only answer the storefront, the admin login only accepts admins' and invited people's emails, and store listings show only published products from the shop's sales channels. The unused `/store/products/price-sort` route is removed.
- 99b5a6b: A signed-in customer can open an order or request a return only when the order was placed with their account; an account with the same email as a guest order no longer counts, because emails are not verified at registration. Guests are asked to contact the shop for returns.
- 99b5a6b: Harden the product review routes: public reviews return only their public fields, the review list has a maximum page size, and the unused `GET /store/reviews` route is removed.
- 99b5a6b: Restock requests can only reach Medusa through the storefront (Turnstile), admin blog and review routes validate their input in middleware, and storefront routes check record ids before putting them in a Medusa path.
- 0fc2ce1: Cache public Medusa data on the storefront server for a minute, send product cards only what they show (the home page's data drops from about 167 KB to 57 KB), look up localized handles only for records that have one, ship a smaller Sentry script, make the report-only Trusted Types rule opt-in (`NUXT_CSP_TRUSTED_TYPES`), and link subcategory pages back to their parent category.
- 99b5a6b: Product card rows, the home hero and the product gallery swipe more smoothly on phones: the track follows the finger once per frame without a jump at the start, moves on its own compositing layer, and a fast flick moves further than a slow drag of the same length. Mouse drags are more reliable too: a drag that starts slightly downward still moves the row, and a drag the browser cancels settles on the nearest card instead of snapping back. The notification's countdown edge no longer flickers on iOS. The mobile menu now opens from the top of the screen instead of below the header.

## 1.6.1

### Patch Changes

- 1905c14: Upgrade Medusa to 2.25, keep password reset links and Facebook sign-in state in the Caching Module, and move the storefront's Tailwind tokens into `@theme`. Notifications show the time left before they close on their coloured edge.
- 328221e: Subscribe newsletter signups straight away instead of asking them to confirm by email, and tell shoppers when their email is already subscribed.

## 1.6.0

### Minor Changes

- 0b9652b: Remove dead code and unused dependencies (checked by Knip), read storefront settings only from `NUXT_*` variables, set the shop name in one place, and send shoppers back to the language they chose with the switcher.

### Patch Changes

- c78fecf: Show the announcement bar, carousel and gallery labels in the shopper's language, send the page language with every storefront API call, and format English email and invoice dates like the site.
- 9462c6b: Translate the remaining carousel and size-option labels, show special offers, best sellers and category listings in the shopper's language, send the page language with every storefront API call (including server-rendered category pages and the announcement bar), keep hreflang links off private pages, keep each app's languages in one record, and check translations and cross-app paths in tests and lint.

## 1.5.0

### Minor Changes

- 97685c0: Send customer emails in the shopper's language: order, return, refund and gift card emails, and the attached invoice PDF, follow the language the order was placed in; the welcome email the language the customer signed up in; the password reset email the language of the page it was requested from; and back-in-stock alerts the language they were requested in. Lithuanian emails link to the storefront's /lt pages and format prices and dates for Lithuanian, and invoices use a font with Lithuanian letters.
  
  The all-products listing has a Lithuanian address, /lt/kategorija/visos-prekes; the English handle under /lt redirects to it. The language switcher on product, category and blog pages links straight to the other language's handle instead of through a redirect.
- 6fbaed0: Replace PostHog with Google Analytics 4. The storefront loads gtag.js only after the shopper accepts analytics cookies, sends page views and the shop's ecommerce events (add and remove from cart, begin checkout, purchase, sign-up, login), and stops and deletes GA's cookies when the shopper declines later. The backend no longer loads the PostHog analytics module.
- 7b98f0a: Give products, categories and blog posts their own Lithuanian URL handles, translate blog and homepage content, and seed Lithuanian text and handles for the sample catalog, blog and homepage. Product search also finds products by their translated names, country names and return reasons follow the page language, a script translates products and shipping options created in the admin, and the language now comes only from the URL instead of a browser or cookie redirect on the home page.
- 7b83065: Show product, category and cart text in the shopper's language: the storefront sends its locale to Medusa's translation module, keeps the cart's locale in step, and the language switcher reloads the page so everything already shown follows it.
- d78dd68: Serve the storefront in Lithuanian under `/lt` with `@nuxtjs/i18n`: translated page paths, localized links, a language switcher, `lang` and hreflang tags, and Lithuanian sitemap and robots entries.
- 7b98f0a: Show the storefront's own text in Lithuanian under /lt: navigation, listings, product pages, cart, checkout, orders, account, sign-in and the help and policy pages. API routes now send message keys that the browser translates, and prices and dates follow the page's language.

## 1.4.0

### Minor Changes

- 503f8a1: Show cart and checkout totals with tax included so the subtotal matches the line prices, open checkout on guest checkout, and let shoppers enter promo codes and gift cards in the checkout order summary.
- e5f7e7c: Align the storefront design tokens with the UI: semantic colour tokens (ink, brand, accent, danger, success, focus) replace raw palette classes, primary buttons use the slate brand colour, and new shared BaseInput, BaseBadge and BaseSpinner components and a single AppPagination replace duplicated markup.
- d3f138c: Build storefront forms from one shared field contract: a new FormField wraps any control with its label, hint and error, and BaseInput and PasswordInput use it. The sign-in, register, reset-password, checkout account, address, order access and restock forms now use these components, and buttons that copied button styles use BaseButton (with a new danger variant).

### Patch Changes

- 4b04add: Add a local Playwright page check (`pnpm check:pages`) with a dev test-account seed script, and accept Cloudflare's current Turnstile test-key responses outside production.
- 4b04add: Add Playwright end-to-end tests for the catalog, search, cart, guest checkout and account access (`pnpm test:e2e`). Adding to the cart right after a page loads now waits for the cart to load instead of failing with "Cart is not ready yet".

## 1.3.0

### Minor Changes

- 0b23de6: Send a nonce-based Content-Security-Policy, report-only for now, with every server-rendered page, and report Trusted Types violations.
- d1c0618: Gift cards and store credit through Medusa's loyalty plugin: shoppers buy gift cards that arrive by email, apply gift card codes in the cart, and signed-in customers use store credit at checkout. Orders fully paid by gift cards or store credit skip the card payment, and order pages, invoices and emails list what each paid.
- 2083c53: Product search and category listings now run on Medusa's Search Module, with typo tolerance, facet filters, price and title sorting, and exact counts with pagination.

### Patch Changes

- 57ebcc3: Show shoppers clear error messages. API routes now send only customer-facing copy and log internal details, and known Medusa refusals (out of stock, invalid promo code, gift card problems, declined payment, an order already being placed) become plain explanations. Pages read errors through one shared helper, show a connection message when the store can't be reached, and no longer show internal or link-supplied text, including on the social sign-in page. A refused checkout payment now explains why and keeps the cart.
- 2340be6: Improve keyboard and screen reader support: a skip link, focus that returns after dialogs and moves to new pages, a real radio group for review ratings, and clearer names and states for header, footer and wishlist controls.

## 1.2.0
### Minor Changes

- cab8f14: Customers can request, track and cancel returns from their order page; staff approve with a return label or decline in the admin. Staff receive the items and refund the outstanding amount from the order in the admin. Customers are emailed when a return is requested, approved with a label, declined, received and refunded.

### Patch Changes

- 64da4a3: Fix Safari scroll jank, the iOS order ID input height and the iOS filters drawer position, use half-width slider cards on mobile when there are two products or fewer, show the product page image beside the buy box on tablets, and rewrite leftover newsletter, invoice and email copy in a professional tone.

## 1.1.0

### Minor Changes

- c0fbc77: Redesign the sign-in, register and reset-password pages and the special offers listing, which gains sorting and an "up to X% off" headline from the on-sale store route.
- 2d4182f: Redesign the blog: per-locale posts and categories, crawlable category pages, a compact listing layout, an article page with table of contents, a "From the blog" homepage section, and bilingual seed data. Fix blog list pagination being ignored by the store API.
- 131c6dc: Redesign category pages with a compact layout, a full-width category banner and new filter panels, keep listing state in the URL, share one Turnstile check across protected forms, and scope special offers to the storefront's sales channels.
- 2bcf15b: Add back-in-stock email notifications, with Turnstile-protected sign-up on product pages
- 2ee6af9: Redesign the homepage with admin-managed banners and SEO text, a two-level header with inline search and a shipping country dialog, swipeable banner and product rails, simpler product cards and footer, and a more compact search page
- f4ef2c8: Redesign the shipping, returns, FAQ, contact, about, privacy, order status, 404 and error pages with a compact shared layout, clearer copy, and canonical, hreflang and breadcrumb metadata.
- b991051: Remove the custom translation and localized-route system. The storefront is English-only with plain Nuxt routes: the Lithuanian route slugs, locale cookie and middleware, language switcher, hreflang links and message files are gone, and old `/lt/**` URLs redirect home. The backend drops the locale field from blog posts, blog categories, homepage banners and the homepage SEO block (now a single block), along with the admin locale pickers and Lithuanian seed data.

### Patch Changes

- 5b11b77: Speed up page loads (cached stylesheet, self-hosted Archivo font, Sentry loaded after the page is ready, Brotli assets), show the homepage benefits strip without truncation on phones, and give product card prices a screen-reader label.

## 1.0.1

### Patch Changes

- 532f6c9: Test the automated version pull request workflow.
