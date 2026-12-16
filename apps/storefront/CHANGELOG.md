# @ecommerce/storefront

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
