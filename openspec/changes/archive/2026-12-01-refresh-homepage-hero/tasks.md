# Tasks

## 1. Licensed Hero Asset

- [x] 1.1 Select an apparel/lifestyle photograph with a suitable desktop and mobile composition, adequate source resolution, and verified commercial-use Creative Commons terms; record creator, title, source, exact license/version, license URL, and modifications, and verify those details against the original source.
- [x] 1.2 Add the optimized image and durable attribution record under the existing public asset conventions, plus a customer-facing linked credit when required by the license; verify the image is served locally and the credit resolves to the source/license.

## 2. Responsive Hero Presentation

- [x] 2.1 Update `MainBanner.vue` to use the selected image, stable intrinsic dimensions, responsive composition/crop, legible value proposition, and visually dominant primary CTA while preserving localized routes; retain source/license details in the asset record without displaying a credit for CC0 media, and verify the MainBanner Nuxt test covers copy, image, and both CTA destinations.
- [x] 2.2 Provide a stable, readable fallback when the hero image fails and verify through a focused component test that content and navigation remain usable without the image.
- [x] 2.3 Review the rendered hero at representative mobile and desktop viewport sizes and verify the image subject, CTA visibility, no horizontal overflow, and no avoidable layout shift.

## 3. Entrance Motion

- [x] 3.1 Add a brief, one-time progressive entrance effect for hero content and optional subtle image settling using composited properties; ensure server-rendered content stays visible without JavaScript and disable non-essential motion for `prefers-reduced-motion`.
- [x] 3.2 Extend focused component coverage for immediate hero usability and image failure, and verify one-time entrance and reduced-motion behavior in Chromium at mobile and desktop sizes; run `pnpm run test:nuxt -- test/nuxt/components/islands/MainBanner.spec.ts`.

## 4. Integration Verification

- [x] 4.1 Run `pnpm run lint`, `pnpm run type-check`, and the relevant Nuxt tests; resolve issues introduced by the hero refresh.
- [x] 4.2 Remove hero image assets made obsolete by the refresh only after confirming they have no remaining references; verify retained legacy hero images are still used by their existing pages.
