These instructions apply to the entire repository unless a deeper `AGENTS.md` overrides them.

## Project

- This is a Nuxt 4 ecommerce application using Vue, TypeScript, Pinia, Tailwind CSS, and server routes under `server/`.
- Use `pnpm` for package management; the repository pins `pnpm@12.25.1` and requires Node.js `>=26.0.0 <27`.
- Treat `app/`, `server/`, `content/`, and `public/` as source directories.
- Do not edit generated outputs such as `.nuxt/`, `.output/`, `dist/`, or `node_modules/`.

## General working guidelines

- Understand the relevant code and conventions before making changes; prefer extending existing patterns over introducing competing approaches.
- Keep changes focused and minimal. Do not refactor unrelated code or change established behavior without a clear reason.
- Prefer fixing root causes over adding one-off workarounds.
- Keep code clear, maintainable, and appropriately typed. Avoid `any`, unnecessary abstractions, and dependencies that are not needed for the task.
- Preserve existing API contracts, route behavior, and business logic unless the request requires a change or you identify a clear defect.
- For ecommerce behavior, account for missing, malformed, or inconsistent data and provide useful loading, empty, and error states where relevant.
- Keep user-facing text professional and production-appropriate; do not introduce fake product, customer, or checkout content.
- Preserve accessibility, SEO, and responsive behavior when changing user-facing features. Use semantic markup, labeled controls, keyboard-operable interactions, and meaningful page metadata where applicable.
- Validate and sanitize untrusted input at appropriate boundaries. Keep secrets and private configuration out of client code, and do not expose internal errors to users.
- Do not commit secrets or local environment files. Keep `.gitignore` aligned with generated outputs and local-only artifacts.

## Nuxt and Vue

- Follow Nuxt and Vue conventions and the more specific guidance in `app/AGENTS.md` for frontend work.
- Prefer Vue Composition API with `<script setup>` and TypeScript, consistent with the surrounding code.
- Use Nuxt data-fetching, routing, runtime config, and server utilities when they fit the existing implementation.
- Keep components and composables focused; make side effects explicit and clean up listeners or watchers when needed.

## Commands

- Install dependencies: `pnpm install`
- Start the development server: `pnpm run dev` (http://localhost:3000)
- Build: `pnpm run build`
- Preview: `pnpm run preview`
- Lint: `pnpm run lint`
- Fix lint issues: `pnpm run lint:fix`
- Type-check: `pnpm run type-check`
- Run tests: `pnpm run test`; unit and Nuxt projects can be run with `pnpm run test:unit` and `pnpm run test:nuxt`.

## Validation

- After changes, run the narrowest relevant validation first.
- For frontend or shared application changes, use `pnpm run lint` and `pnpm run type-check` when appropriate.
- For server-side changes, run relevant tests or checks before broader validation.
- If a command fails because of an unrelated pre-existing issue, report the failure without changing unrelated code.
