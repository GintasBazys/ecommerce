# Proposal

## Why

The homepage hero currently leads with custom vector apparel artwork and a full-viewport dark overlay, which does not provide the authentic product context or visual appeal expected from an apparel storefront. A more focused, responsive hero with properly licensed photography and restrained motion can communicate the offer faster while preserving performance and accessibility.

## What Changes

- Replace the current hero artwork with a locally served, appropriately composed apparel/lifestyle photograph under a documented open Creative Commons license, including required attribution.
- Refine hero hierarchy and responsive presentation so the value proposition and primary shopping action are clear without overwhelming the first viewport, especially on mobile.
- Add a brief, one-time entrance treatment for hero content and imagery that respects reduced-motion preferences and does not delay the critical image or CTA.
- Preserve localized navigation behavior and existing destinations.

## Capabilities

### New Capabilities

- `homepage-hero-experience`: Customer-facing homepage hero presentation, media licensing, responsive hierarchy, and accessible entrance motion.

### Modified Capabilities

None.

## Impact

- Affects `app/components/islands/MainBanner.vue`, its Nuxt component test, and the homepage hero image asset and attribution record under `public/`.
- No API, commerce-flow, or dependency changes are expected.
