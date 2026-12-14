# Storefront design system

Tokens live in `apps/storefront/tailwind.config.ts`; shared classes live in `apps/storefront/app/assets/css/tailwind.css`. Prefer, in this order: a shared component, a `ui-*` class, a token utility, and only then a raw Tailwind palette class. Do not add hex values or arbitrary colour, font-size, radius or shadow values (`text-[…]`, `shadow-[…]`); add a token instead.

## Colour tokens

Semantic scales alias Tailwind's palette, so changing an alias in the config recolours the whole storefront.

| Token | Aliases | Use for |
| --- | --- | --- |
| `ink-primary` / `-secondary` / `-muted` / `-subtle` | slate 950 / 700 / 600 / 500 | Text on light surfaces: headings and strong text, body copy, supporting text, captions and placeholders |
| `brand` (`DEFAULT`, `hover`, `soft`) | slate 950 / 800 / 100 | Primary actions and the current-page state (for example `ui-btn-primary` and the current pagination item) |
| `accent-50…950` | amber | Gold highlights: tints, links, badges, markers, hover borders |
| `accent-cta`, `accent-cta-hover` | muted gold `#cda45e` / `#d8b57a` | Accent buttons and the cart badge only |
| `danger-*` | rose | Errors, destructive actions, invalid fields |
| `success-*` | emerald | Confirmations and positive status |
| `warning-*` | amber | Warning notices (`AlertMessage tone="warning"`) |
| `focus` | amber 300 | Every focus ring: `focus-visible:ring-2 focus-visible:ring-focus focus-visible:outline-hidden` |
| `surface-soft` / `surface-raised` | slate 50 / white | Page section and card backgrounds |

Raw `slate-*` stays the neutral scale for borders, dividers and text on dark surfaces such as the header and footer (`text-slate-200`, `text-white/85`). Do not use raw `amber`, `rose`, `red` or `emerald`; use the semantic name.

Config colours are inlined into utilities and are **not** emitted as `--color-ink-*` CSS variables. In custom CSS, use `@apply` (as `tailwind.css` does) instead of `var(--color-ink-primary)`.

## Type, radius, shadow, width

- **Labels:** `text-label-xs` (0.72rem) and `text-label-sm` (0.78rem) with `tracking-label` or `tracking-label-tight`, for small uppercase text. Everything else uses Tailwind's `text-xs…text-5xl`.
- **Radius:** use Tailwind's scale by role: `rounded-lg` for small icon buttons, `rounded-xl` for fields (`ui-field`), `rounded-2xl` for cards and inline panels, `rounded-3xl` for dialogs and large panels, and `rounded-full` for buttons, pills and badges.
- **Shadow:** `shadow-card` for resting cards and controls, `shadow-panel` for floating menus and popovers, `shadow-elevated` for dialogs, drawers and toasts, and `shadow-sticky` for bars pinned to the bottom of the viewport. `shadow-sm` is fine for small controls.
- **Width:** `max-w-measure` (68ch) for long-form reading text.

## Shared classes

| Class | Use |
| --- | --- |
| `ui-btn-primary`, `ui-btn-secondary`, `ui-btn-accent` | Links (`NuxtLink`) that look like buttons; for `<button>` use `BaseButton` |
| `ui-field` | Text inputs and textareas, including custom shapes (add `rounded-full` and so on). `aria-invalid="true"` turns it red |
| `ui-eyebrow` | Small gold uppercase kicker above a heading (blog category); override the colour on dark backgrounds (`ui-eyebrow text-accent-200`) |
| `richtext` | CMS or Markdown HTML in articles and info pages |

## Components (`app/components/`)

| Component | Use | Notes |
| --- | --- | --- |
| `Shared/BaseButton` | Every `<button>` | `variant`: `plain` (default, caller styles it), `primary`, `secondary`, `accent`. `size`: `sm`, `md`, `lg`, `icon` on any variant. `loading` disables, sets `aria-busy` and shows a spinner. `block` makes it full width |
| `Shared/BaseSpinner` | Loading indicator | Tinted by `text-*`; sizes `sm`, `md`, `lg`. It is `aria-hidden`, so pair it with text or a live region |
| `Shared/BaseBadge` | Uppercase pill label ("Search", "Latest") | `tone`: `accent`, `neutral`, `brand`; `size`: `sm`, `md`; `as`: `span` or `p` |
| `Forms/BaseInput` | Labelled text field | Wires the label, `hint` and `error` to `aria-describedby` and `aria-invalid`. `multiline` renders a textarea; supports `v-model.trim`. Use plain `ui-field` only when one error message is shared between fields |
| `Forms/PasswordInput` | Password with show/hide | |
| `Shared/BaseSelect` | Native select | |
| `Shared/AlertMessage` | Inline error, warning or success message | Errors use `role="alert"` and the others `role="status"`; optional `dismissible` |
| `Shared/AppSnackbar` | Toasts via `useSnackbar()` | |
| `Shared/BaseModal` | Dialogs, bottom sheets and drawers (`mobile-mode`: `center`, `sheet`, `drawer`) | Handles focus trap, Escape, scroll lock and backdrop close |
| `Shared/AppPagination` | Numbered pagination | With `page-href`, items are crawlable links (`:page="current"`); without it they are buttons bound with `v-model:page` |
| `Shared/StarRating`, `Shared/QuantityStepper`, `Shared/AppBreadcrumbs` | As named | |

When a pattern repeats in three or more places, add a token, a `ui-*` class or a component here rather than copying class strings.
