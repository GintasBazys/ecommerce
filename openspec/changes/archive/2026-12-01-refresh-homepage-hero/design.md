# Design

## Context

See `proposal.md` for motivation and `specs/homepage-hero-experience/spec.md` for observable requirements. The homepage renders `MainBanner` as a Nuxt island. The banner currently uses a local custom SVG, an eager high-priority image, a full-viewport section, two localized links, and CSS injected from the component. The component has a focused Nuxt test but no entrance-motion coverage.

The asset must be suitable for an apparel storefront, locally served for predictable performance, and documented so its license and attribution remain verifiable. The hero is above the fold and its media is a likely Largest Contentful Paint element.

## Goals / Non-Goals

**Goals:**

- Use verified, high-resolution Creative Commons photography with a crop that works for the hero's copy placement and mobile layout.
- Keep the offer and primary CTA easy to scan, with image treatment and spacing responsive to mobile and desktop.
- Add restrained, one-time entrance motion without making server-rendered content depend on JavaScript or delaying the critical image.
- Keep asset provenance and customer-facing attribution discoverable.

**Non-Goals:**

- Adding a rotating carousel, autoplay video, or remote image-service dependency.
- Changing the homepage's destinations, commerce behavior, or broader page content.
- Redesigning global navigation or introducing a site-wide motion system.

## Decisions

### 1. Use a locally stored, individually verified CC-licensed photograph

Source a landscape apparel/lifestyle image from a repository that exposes the original license metadata (Openverse can discover candidates). Verify the image's original page, creator, commercial-use permission, exact license/version, and sufficient source resolution before adopting it. Prefer CC0 or a clear CC BY license; do not use an image with unclear provenance or only a platform's generic "free use" terms. Store the optimized asset with the existing public image assets and record the title, creator, source URL, license URL/version, and modifications in a durable attribution record. Include a compact linked credit in the hero or immediately adjacent to it for attribution-required media.

**Alternative considered:** Load the image directly from a stock-photo CDN. Rejected because the storefront would depend on a third-party runtime host and attribution/provenance would be less durable.

### 2. Favor an editorial split/composed hero over a full-viewport text overlay

Use the photograph as a prominent visual with a clear text area and sufficient negative space, keeping the value proposition and one primary shopping action prominent. Keep the existing browse-all destination as a visibly secondary action if it remains in the composition. On mobile, stack or otherwise recompose content so the CTA stays easy to reach and the image subject is not lost to desktop cropping. Set a deliberate, stable aspect ratio/minimum size instead of requiring a full viewport of hero content.

**Alternative considered:** Keep the existing full-bleed overlay and only swap the image. Rejected because it preserves the current height and competing visual structure that prompted the redesign.

### 3. Treat entrance motion as progressive enhancement

Use a short CSS entrance sequence limited to opacity and small transforms, applied once to hero content and optionally a subtle image settle. Server-rendered text and links remain visible and usable if JavaScript does not run; the image and CTA are not gated on animation completion. Disable the effect under `prefers-reduced-motion` and avoid a repeating or autoplay effect.

**Alternative considered:** Add a motion library or animate continuously. Rejected because a lightweight first-load treatment does not justify a dependency or ongoing movement.

### 4. Preserve current route contracts and image loading priority

Keep the existing localized links and destinations. Continue prioritizing the above-the-fold hero image and provide intrinsic dimensions/aspect ratio to prevent layout shift. Use the existing Nuxt image component and configuration for responsive delivery and compression, subject to confirming it handles the selected local format correctly.

**Alternative considered:** Change homepage navigation or route behavior as part of the visual refresh. Rejected to keep this change focused on the hero experience.

## Risks / Trade-offs

- **[CC BY requires attribution and license terms must be followed]** -> Keep complete source/license metadata in the repository and a linked credit near the displayed image.
- **[A candidate may be technically licensed but visually weak or too small]** -> Approve the actual source image against the crop, mobile composition, and source-resolution needs before integration; continue searching if it fails.
- **[Entrance effects can worsen perceived loading or accessibility]** -> Keep content visible without JavaScript, animate only once, honor reduced motion, and do not delay image/CTA availability.
- **[A hero crop may differ substantially across screen sizes]** -> Review desktop and mobile crop behavior using the real chosen image and adjust positioning or provide a separately licensed crop only if needed.

## Migration Plan

1. Select and verify the image and add its attribution record alongside the optimized local asset.
2. Refine the hero composition, responsive sizing, CTA hierarchy, and linked image credit while preserving current destinations.
3. Add progressive, reduced-motion-aware entrance motion and focused tests for content, links, media fallback/layout, and motion preference behavior.
4. Verify the homepage at mobile and desktop widths and check image loading priority/layout stability.

Rollback is limited to restoring the previous `MainBanner` presentation and its artwork reference; no data or API migration is required.
