# Storefront design system

Tokens and shared classes live in `apps/storefront/app/assets/css/tailwind.css`: tokens in its `@theme` block, classes in `@layer components`. There is no `tailwind.config.ts`. Prefer, in this order: a shared component, a `ui-*` class, a token utility, and only then a raw Tailwind palette class. Do not add hex values or arbitrary colour, font-size, radius or shadow values (`text-[…]`, `shadow-[…]`); add a token instead.

## Colour tokens

Semantic scales alias Tailwind's palette (`--color-ink-primary: var(--color-slate-950)`), so changing an alias in `@theme` recolours the whole storefront. A token's name is its utility minus the namespace: `--color-ink-primary` gives `text-ink-primary`, `--shadow-card` gives `shadow-card`.

| Token | Aliases | Use for |
| --- | --- | --- |
| `ink-primary` / `-secondary` / `-muted` / `-subtle` | slate 950 / 700 / 600 / 500 | Text on light surfaces: headings and strong text, body copy, supporting text, captions and placeholders |
| `brand` (`DEFAULT`, `hover`, `soft`) | slate 950 / 800 / 100 | Primary actions and the current-page state (for example `ui-btn-primary` and the current pagination item) |
| `accent-50…950` | amber | Gold highlights: tints, links, badges, markers, hover borders |
| `accent-cta`, `accent-cta-hover` | muted gold `#cda45e` / `#d8b57a` | Accent buttons and the cart badge only |
| `danger-*` | rose | Errors, destructive actions, invalid fields |
| `success-*` | emerald | Confirmations and positive status |
| `warning-*` | amber | Warning notices (`AlertMessage tone="warning"`) |
| `focus` | amber 300 | Focus rings on buttons, links and custom controls: `focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden`. Text fields (`ui-field`) use a softer `accent-100` halo with an `accent-400` border instead |
| `surface-soft` | slate 50 | Tinted page sections and panels (cards stay `bg-white`) |

Raw `slate-*` stays the neutral scale for borders, dividers and text on dark surfaces such as the header and footer (`text-slate-200`, `text-white/85`). Do not use raw `amber`, `rose`, `red` or `emerald`; use the semantic name.

Tokens are CSS variables, so custom CSS can use `var(--color-ink-primary)` as well as `@apply`. A component `<style>` that uses `@apply` needs `@reference` to the stylesheet by relative path first (see `Home/HomeSeoContent.vue`).

## Type, radius, shadow, width

- **Labels:** `text-label-xs` (0.72rem) and `text-label-sm` (0.78rem) with `tracking-label` or `tracking-label-tight`, for small uppercase text. Everything else uses Tailwind's `text-xs…text-5xl`.
- **Radius:** use Tailwind's scale by role: `rounded-lg` for small icon buttons, `rounded-xl` for fields (`ui-field`), `rounded-2xl` for cards and inline panels, `rounded-3xl` for dialogs and large panels, and `rounded-full` for buttons, pills and badges.
- **Shadow:** `shadow-card` for resting cards and controls, `shadow-panel` for floating menus and popovers, `shadow-elevated` for dialogs, drawers and toasts, and `shadow-sticky` for bars pinned to the bottom of the viewport. `shadow-sm` is fine for small controls.
- **Width:** `max-w-measure` (68ch) for long-form reading text.

## Shared classes

| Class | Use |
| --- | --- |
| `ui-btn-primary`, `ui-btn-secondary`, `ui-btn-accent`, `ui-btn-danger` | Links (`NuxtLink`) that look like buttons; for `<button>` use `BaseButton` with the matching `variant` |
| `ui-sale-badge` | Red discount label ("Sale", "−20%") on cards, the gallery and the buy box; add position and size tweaks locally |
| `ui-label` | Field labels and fieldset legends (`FormField` uses it); use it directly only for a legend or a label outside a field component |
| `ui-field` | Text inputs and textareas, including custom shapes (add `rounded-full` and so on). `aria-invalid="true"` turns it red. Do not add border-colour utilities (`border-white/15`…): utilities beat the components layer and switch off its focus and invalid borders |
| `ui-eyebrow` | Small gold uppercase kicker above a heading (blog category); override the colour on dark backgrounds (`ui-eyebrow text-accent-200`) |
| `richtext` | CMS or Markdown HTML in articles and info pages |

## Components (`app/components/`)

| Component | Use | Notes |
| --- | --- | --- |
| `Shared/BaseButton` | Every button that looks like a button | `variant`: `plain` (default, caller styles it), `primary`, `secondary`, `accent`, `danger` (destructive confirmations). `size`: `none` (default, the variant's own sizing; adjust height or padding with classes) or `icon` (square 44px). `loading` disables, sets `aria-busy` and shows a spinner: before the label, or replacing the icon with `size="icon"`. Use `class="w-full"` for full-width buttons. Custom controls with their own look (tabs, steppers, chips, disclosure toggles, carousel dots) stay native `<button type="button">` |
| `Shared/BaseSpinner` | Loading indicator | Tinted by `text-*`; sizes `sm`, `md`, `lg`. It is `aria-hidden`, so pair it with text or a live region |
| `Shared/BaseBadge` | Uppercase pill label ("Search", "Latest") | `tone`: `accent`, `neutral`, `brand`; `size`: `sm`, `md`; `as`: `span` or `p` |
| `Forms/FormField` | Label, hint and error around any control | The shared field contract (`FieldProps` in `app/types/forms.ts`): `id`, `label`, `error`, `hint`, `optional`, `invalid` (an error shown elsewhere, such as one message shared by several fields; pair with `described-by`), `announce-error` (`role="alert"` for errors that arrive after submitting, such as a server response). The default slot gets `{ id, describedBy, invalid }` to bind on the control; `label-action` puts content beside the label ("Forgot password?"); `error` renders rich error content. Use it directly for selects and custom controls |
| `Forms/BaseInput` | Labelled text field or textarea | `FormField` contract plus `multiline`; supports `v-model.trim`. `class` goes on the wrapper; other attributes, including a caller's `aria-describedby`, go on the control |
| `Forms/PasswordInput` | Labelled password field with show/hide | `FormField` contract plus `autocomplete` (`current-password` or `new-password`, which adds the password rules) |
| `Shared/BaseSelect` | Native select | A bare control: wrap it in `FormField` when it needs a label (see `CheckoutAddressFields`) |
| `Shared/AlertMessage` | Inline error, warning or success message | Errors use `role="alert"` and the others `role="status"`; optional `dismissible` |
| `Shared/AppSnackbar` | Toasts via `useSnackbar()` | |
| `Shared/BaseModal` | Dialogs, bottom sheets and drawers (`mobile-mode`: `center`, `sheet`, `drawer`) | Handles focus trap, Escape, scroll lock and backdrop close |
| `Shared/AppPagination` | Numbered pagination | With `page-href`, controls are crawlable links (`:page="current"`); without it they are buttons bound with `v-model:page`. Same markup otherwise; in button mode focus moves to the new current page. It renders nothing for a single page |
| `Shared/StarRating`, `Shared/QuantityStepper`, `Shared/AppBreadcrumbs` | As named | |

When a component's `defineProps` uses an imported type (such as `FieldProps`), import it by relative path (`../../types/forms`), not `~/types/…`: the SFC compiler resolves those types itself, and `nuxt dev` fails with "Unresolvable type reference" even though the build passes.

Build forms from `BaseInput`, `PasswordInput` and `FormField`; do not hand-wire labels, hints and error ids. When a pattern repeats in three or more places, add a token, a `ui-*` class or a component here rather than copying class strings.
