# @ecommerce/backend

## 0.3.1

### Patch Changes

- 4b04add: Add a local Playwright page check (`pnpm check:pages`) with a dev test-account seed script, and accept Cloudflare's current Turnstile test-key responses outside production.

## 0.3.0

### Minor Changes

- d1c0618: Gift cards and store credit through Medusa's loyalty plugin: shoppers buy gift cards that arrive by email, apply gift card codes in the cart, and signed-in customers use store credit at checkout. Orders fully paid by gift cards or store credit skip the card payment, and order pages, invoices and emails list what each paid.
- 2083c53: Product search and category listings now run on Medusa's Search Module, with typo tolerance, facet filters, price and title sorting, and exact counts with pagination.

## 0.2.0
### Minor Changes

- cab8f14: Customers can request, track and cancel returns from their order page; staff approve with a return label or decline in the admin. Staff receive the items and refund the outstanding amount from the order in the admin. Customers are emailed when a return is requested, approved with a label, declined, received and refunded.
- 3d041f5: Send fulfillment, shipment, delivery and cancellation emails, and redesign all transactional emails on one compact, email-client-safe layout.

### Patch Changes

- 64da4a3: Fix Safari scroll jank, the iOS order ID input height and the iOS filters drawer position, use half-width slider cards on mobile when there are two products or fewer, show the product page image beside the buy box on tablets, and rewrite leftover newsletter, invoice and email copy in a professional tone.

## 0.1.0

### Minor Changes

- c0fbc77: Redesign the sign-in, register and reset-password pages and the special offers listing, which gains sorting and an "up to X% off" headline from the on-sale store route.
- 2d4182f: Redesign the blog: per-locale posts and categories, crawlable category pages, a compact listing layout, an article page with table of contents, a "From the blog" homepage section, and bilingual seed data. Fix blog list pagination being ignored by the store API.
- 2bcf15b: Add back-in-stock email notifications, with Turnstile-protected sign-up on product pages
- 2ee6af9: Redesign the homepage with admin-managed banners and SEO text, a two-level header with inline search and a shipping country dialog, swipeable banner and product rails, simpler product cards and footer, and a more compact search page
- b991051: Remove the custom translation and localized-route system. The storefront is English-only with plain Nuxt routes: the Lithuanian route slugs, locale cookie and middleware, language switcher, hreflang links and message files are gone, and old `/lt/**` URLs redirect home. The backend drops the locale field from blog posts, blog categories, homepage banners and the homepage SEO block (now a single block), along with the admin locale pickers and Lithuanian seed data.

### Patch Changes

- 131c6dc: Redesign category pages with a compact layout, a full-width category banner and new filter panels, keep listing state in the URL, share one Turnstile check across protected forms, and scope special offers to the storefront's sales channels.
