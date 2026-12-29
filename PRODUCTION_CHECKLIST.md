# Ecommerce production readiness checklist

Use one copy per release. This is a verification plan, not evidence that the shop is ready.

| Release field | Value |
| --- | --- |
| Candidate commit and image digests | Pending |
| Deploy target, environment and configuration revision | Pending (Hetzner stack in `deploy/hetzner/`) |
| Enabled countries, currencies and payment methods | Pending |
| Release owner and review date (UTC) | Pending |
| Recommendation | HOLD |

## Instructions for agents

1. Read [AGENTS.md](AGENTS.md) and the [Hetzner runbook](deploy/hetzner/README.md). Identify the exact release candidate. Do not assume an open PR, a local fix or a previous CI run is part of it.
2. Work by stable ID. Default to verification only. Use synthetic customers, Stripe test mode, isolated staging data and a test mailbox. Do not deploy, change production settings, restore live data, charge customers or send real emails as part of this review.
3. Record one result per ID in the evidence log. Use `PASS`, `FAIL`, `BLOCKED`, `NOT_RUN` or `N/A`. Missing evidence means `NOT_RUN`. Missing access or prerequisites means `BLOCKED`; name the next action and owner. Never include secrets, real env files, customer data or raw session logs.
4. Mark `[x]` only for `PASS` with current evidence. Leave other results unchecked. Only the release owner can approve `N/A`, with a reason. Reopen affected checks when code, configuration or infrastructure changes.
5. **HOLD** if any required check lacks a pass or approved exemption. Otherwise recommend **READY FOR OWNER REVIEW**. Only the release owner authorizes launch. Return the recommendation, unresolved IDs, evidence links and next actions.

## Required before launch

### Environment

- [ ] ENV-01 — A staging environment exists and mirrors production: the same `deploy/hetzner` Compose stack, Cloudflare and Caddy setup, Storage Box uploads mount and server size, with its own domains, database, Stripe test keys, test mailbox and `NUXT_SITE_INDEXABLE=false`. Record its URL and configuration revision. Without it, every check below that needs staging is `BLOCKED`.

### Build and release

Run from the repository root with Node 26 and the root-pinned pnpm. Capture each command's result separately. A green [CI run](.github/workflows/ci.yml) covers only the steps it actually ran.

- [ ] BUILD-01 — `pnpm install --frozen-lockfile` succeeds on a clean checkout.
- [ ] BUILD-02 — `pnpm run lint` passes.
- [ ] BUILD-03 — `pnpm run type-check` passes.
- [ ] BUILD-04 — `pnpm run test` passes for storefront and backend. Record counts and skipped tests.
- [ ] BUILD-05 — `pnpm run build` completes for both Nuxt and Medusa, including backend scripts.
- [ ] BUILD-06 — Both release images build and start in staging. Record digests; confirm storefront, backend, PostgreSQL and Redis are healthy.
- [ ] BUILD-07 — Run by CI on every pull request and before each deploy (confirm the run is green for the release commit); to run them by hand, use disposable PostgreSQL for `pnpm --filter @ecommerce/backend test:integration:http` and `pnpm --filter @ecommerce/backend test:integration:modules`. The HTTP suite passes; the module suite is empty until a module gets an integration test.
- [ ] REL-01 — Rehearse migrations against representative staging data. Existing orders, balances and catalog entries remain readable and correct.
- [ ] REL-02 — Rehearse rollback in staging. Record the previous image versions, schema compatibility, recovery steps and who can stop checkout.
- [ ] REL-03 — After a fresh deploy, the product search index is `ready` and search returns the current catalog without waiting for the hourly reindex. The scheduled jobs `reindex-product-search` (hourly) and `process-restock-requests` (every 5 minutes) run under `WORKER_MODE=shared`: confirm a run of each in the logs.

### Store data

- [ ] DATA-01 — The production store is configured for each enabled market: regions, currencies, sales channel, publishable key linked to that channel, stock locations, shipping options, tax rates, return reasons, prices and stock levels. Record who reviewed it.
- [ ] DATA-02 — Seed and demo content is removed or replaced: sample products, blog posts, homepage banners and SEO text, and any test customers, orders or discounts. No `example.com` or placeholder text shows on the storefront or in emails.
- [ ] DATA-03 — Each admin user is a named person with a strong, unique password. No shared or test admin accounts remain. The owner records who has admin access.

### Checkout and money movement

Compare storefront totals with Medusa orders and Stripe test records. A success page alone is insufficient.

- [ ] PAY-01 — Guest and signed-in shoppers each complete checkout, including a 3D Secure challenge. Each purchase produces one order with the expected payment status, amount and currency.
- [ ] PAY-02 — Decline, cancel authentication and retry. The cart survives, failed attempts create no paid orders and the successful retry charges once.
- [ ] PAY-03 — Double submission and repeated or delayed Stripe test webhooks do not duplicate orders, charges, inventory deductions or fulfillment.
- [ ] PAY-04 — Close the browser after payment and simulate interrupted order creation in staging. Every successful payment maps to an order or a documented, alerted reconciliation case. Demonstrate recovery without another charge.
- [ ] PAY-05 — Full and partial refunds reconcile across Stripe, Medusa and customer records. Recheck remaining refundable amounts.
- [ ] PAY-06 — Discounts, gift cards, store credit and mixed payments produce correct balances after success, cancellation and refund.
- [ ] PAY-07 — Payment methods and wallets enabled in the live Stripe account match the release's enabled payment methods and each region's currencies. If Apple Pay or Google Pay is offered, the production domain is registered with Stripe and the wallet button appears on supported devices.
- [ ] SHOP-01 — For each enabled region, compare expected tax, shipping, discounts and currency with cart, checkout and invoice. Changing country recalculates totals before payment.
- [ ] SHOP-02 — Two test shoppers attempt to buy the last non-backorderable unit. Only one succeeds; the other is not charged and can recover.
- [ ] SHOP-03 — Test fulfillment and cancellation. The test mailbox receives the correct confirmation and shipping messages; invoice totals and recipients match the order.
- [ ] SHOP-04 — Request a return from the storefront, receive it in the admin and refund it. Return reasons, return shipping, refund amount, restocking and the customer's return emails are correct. Repeat for a guest order.
- [ ] SHOP-05 — Every customer email arrives in the test mailbox, renders on desktop and mobile mail clients, and links to the correct domain: account created, password reset, order placed, updated, canceled, fulfillment created, shipment, delivery, return requested and received, refund, gift card purchase and restock notification.
- [ ] SHOP-06 — Owner confirms SPF, DKIM and DMARC for the sending domain. Messages from staging to Gmail and Outlook test inboxes arrive in the inbox, not spam, with the correct sender name and reply-to (`SUPPORT_EMAIL`).
- [ ] SHOP-07 — Complete browse → cart → checkout with 3D Secure on current iOS Safari, Android Chrome, desktop Chrome, Firefox and Safari. Record versions. Payment popups, wallet buttons and Turnstile work on each.

### Security and privacy

- [ ] SEC-01 — Existing authorization tests confirm isolation of carts, account data, guest orders and invoices across sessions. Logout and expired access revoke protected views.
- [ ] SEC-02 — Owner confirms production admin access controls, restricted origins, secure session cookies, proxy authentication and separation of live and test credentials. Record confirmation, never values.
- [ ] SEC-03 — Sign-in, password reset and protected forms work in staging. Server-side Turnstile validation and configured rate limits pass their regression tests.
- [ ] SEC-04 — Operator verifies HTTPS redirects, certificate renewal, HSTS and opener policy at the Cloudflare edge. Confirm payment and login popups still work. A `preload` directive alone does not establish browser list membership.
- [ ] SEC-05 — Record effective CSP and Trusted Types modes separately. For nonce CSP, verify fresh nonces across independent responses, no shared HTML caching and delivery of a test report. Report-only does not block scripts.
- [ ] SEC-06 — Review sanitized error, analytics and email events. No credentials, payment details or unnecessary customer information appear. Nonessential tracking respects refusal and withdrawal of consent. Newsletter signup (Mailchimp) adds people only with recorded consent and a double opt-in, or is disabled.
- [ ] SEC-07 — Owner confirms live Stripe account, webhook destination and event configuration match the release, and transactional email sender verification is complete.
- [ ] SEC-08 — Google and Facebook sign-in work in staging and, for production, the apps are in live (published) mode with only the production callback URLs registered. Signing in links to the existing customer with that email or creates one, and never exposes another customer's account. If a provider is not launched, its keys are unset and its button is hidden.
- [ ] SEC-09 — Operator confirms server hardening: SSH accepts keys only and no root login, unattended security upgrades are active, the Hetzner Cloud Firewall allows only the ports in the runbook (web ports limited to Cloudflare if proxied), and env files are `chmod 600`. The `HETZNER_*` secrets exist only in the GitHub `production` environment, which has a required reviewer, not among the repository secrets.
- [ ] SEC-10 — `pnpm audit --prod` and a vulnerability scan of both release images show no unresolved high or critical findings, or each has an owner-approved exemption. A rotation procedure exists for every secret (Medusa JWT and cookie, proxy and order access secrets, Stripe, Resend, OAuth, Turnstile, Storage Box, backup key).
- [ ] SEC-11 — Production sets `NUXT_PUBLIC_GOOGLE_ANALYTICS_ID` to the production GA4 property; staging uses another property or none. In the property: data retention 2 months, Google Signals off, granular location and device data off. In the web stream's enhanced measurement, turn "Page changes based on browser history events" off: GA counts the first page, and the storefront sends later page views itself once their titles are set, so leaving it on counts every navigation twice. Register `site_language` as an event-scoped custom dimension. In DebugView, confirm that nothing arrives before Accept, that `page_view`, `add_to_cart`, `begin_checkout` and `purchase` arrive after it, and that nothing arrives after declining in "Cookie settings".

### Accessibility and customer obligations

- [ ] A11Y-01 — Complete browse → product → cart → checkout using only the keyboard. Verify skip link, visible focus, modal containment, Escape, focus restoration and navigation to main content.
- [ ] A11Y-02 — With a screen reader, verify cart counts, control names and states, validation errors and order confirmation. Record browser and assistive technology.
- [ ] A11Y-03 — On mobile and at 200% zoom, complete checkout without clipped controls or obscured errors. Verify contrast and meaningful product image alternatives.
- [ ] LEGAL-01 — Business owner confirms applicable privacy, consent, accessibility, tax, invoice, returns and cancellation obligations for launch markets. Link the review and published policies.
- [ ] LEGAL-02 — Invoices carry sequential, gap-free numbers and the seller's legal name, address, company and VAT numbers as the launch markets require. The storefront shows the same company and contact details.
- [ ] LEGAL-03 — A written procedure handles customer requests to access, export, correct or delete their data, including orders that must be kept for tax reasons. Name the owner and response deadline.

### Search engines

- [ ] SEO-01 — Staging sends `Disallow: /` in `robots.txt` and noindex on pages. Production, with `NUXT_SITE_INDEXABLE` unset, allows indexing except private paths. The sitemap lists real product, category and blog URLs on the production domain. Canonical URLs, titles, the site name (`SITE_NAME`) and social preview tags are correct. The 404 page and an error page render with the shop layout.

### Reliability and recovery

- [ ] OPS-01 — Owner specifies maximum acceptable data loss and downtime. Verify recent off-server database backups, upload snapshots, retention and failure alerts against those targets. Dumps are encrypted (`BACKUP_AGE_RECIPIENT` set, private key stored apart from the Storage Box), or the owner approves plain dumps. The owner decides whether a copy outside Hetzner is needed.
- [ ] OPS-02 — Operator provides evidence of an isolated restore drill for database and uploads. Verify sample orders, balances and product images. Record backup age and elapsed recovery time against OPS-01. `deploy/hetzner/restore-drill.sh` restores a dump on your own machine (README, Restore drill).
- [ ] OPS-03 — Test alerts reach the designated responder for downtime, application errors, resource exhaustion, failed backups and payment reconciliation failures.
- [ ] OPS-04 — Agree on peak traffic, latency and error limits before staging load tests. Record measured latency, errors, memory and restarts on comparable hardware; results meet those limits.
- [ ] OPS-05 — Name the launch responder, monitoring window, stop conditions and rollback owner. Include a procedure for reconciling orders received during an incident.
- [ ] OPS-06 — Error monitoring covers both apps. The storefront reports to Sentry with source maps uploaded for this release. The backend reports to its own project once `SENTRY_DSN` is set in `backend.env`. Source maps need the `SENTRY_AUTH_TOKEN` secret and the `SENTRY_ORG` and `SENTRY_PROJECT` variables. Trigger one test error per app and check that it arrives without customer data. Production Google Analytics property and Sentry projects are separate from staging and development.
- [ ] OPS-07 — Disk usage on the server has an alert threshold. After a deploy, only the images of the current and the previous release remain (`deploy.sh` removes the others), container logs stay capped, and local dumps plus database growth fit the 40 GB disk with headroom.
- [ ] OPS-08 — On staging, mobile Lighthouse or field data for the homepage, a product page, a category page and checkout meet agreed Core Web Vitals targets (for example LCP under 2.5 s, INP under 200 ms, CLS under 0.1). Record the results.

## After authorized deployment

These are operator checks, not pre-launch gates. Escalate failures to the responder in OPS-05 immediately.

- [ ] LIVE-01 — Confirm deployed digests and service health. Check homepage, search, product, cart and checkout rendering without placing a live order. `robots.txt` allows indexing and the sitemap uses the production domain.
- [ ] LIVE-02 — Verify actual edge headers, HTML caching and integration errors. Review Stripe webhook delivery and order reconciliation during the monitoring window.
- [ ] LIVE-03 — Confirm the first scheduled backup reaches off-server storage, is encrypted (`.dump.age`) and monitoring remains active.

## Follow-up work (non-blocking)

- [ ] NEXT-01 — CI builds both apps and runs the E2E tests. Add the Stripe test keys (`E2E_STRIPE_SECRET_KEY`, `E2E_STRIPE_PUBLIC_KEY`) so that the two payment tests run instead of being skipped.
- [ ] NEXT-02 — If CSP is report-only, assign an owner and review date. Verify Stripe, Turnstile, Cloudflare, consented Google Analytics and Sentry before enforcement. Track Trusted Types separately: it is off unless `NUXT_CSP_TRUSTED_TYPES=true`, which adds a report-only audit; turn it on for a review window only.
- [ ] NEXT-03 — Revisit backup frequency, point-in-time recovery and single-server capacity as order volume grows.
- [x] NEXT-04 — Backend error reporting: Sentry, started by `apps/backend/instrumentation.ts`.

## Evidence log

Append results; the latest entry for the matching candidate and environment applies. Link sanitized artifacts or summarize the observed outcome. Include the reason and approving owner for exemptions.

| ID | UTC date | Candidate / environment | Result | Command or evidence | Owner / next action |
| --- | --- | --- | --- | --- | --- |
| OPS-02 | 2026-12-23 | Development, dump of a seeded shop | Partial | `restore-drill.sh` restored it and refused a cut-off dump and a wrong key; Medusa started on a database restored with the README commands | Owner: repeat with a production dump and the uploads |
