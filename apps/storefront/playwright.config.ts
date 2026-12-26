// End-to-end tests for the storefront's critical flows (catalog, cart, checkout, account access). They drive the
// running dev servers (`pnpm dev`, `pnpm dev:backend`), or in CI the production builds, in Chromium and refuse to run
// against anything but a local host, because they create carts, customers' sessions and test orders. Run them with
// `pnpm test:e2e` from the root.

import { existsSync } from "node:fs"
import { join } from "node:path"

import { defineConfig, devices } from "@playwright/test"

const ENV_FILE = join(import.meta.dirname, ".env")
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])

if (existsSync(ENV_FILE)) {
    // Loads PAGE_CHECK_* and E2E_* values; process.env values already set win.
    process.loadEnvFile(ENV_FILE)
}

// The storefront dev server listens on 127.0.0.1 only (`nuxt dev --host 127.0.0.1`), and localhost may resolve to ::1.
const baseURL = process.env.E2E_BASE_URL || process.env.PAGE_CHECK_BASE_URL || "http://127.0.0.1:3000"
const { hostname } = new URL(baseURL)

if (!LOCAL_HOSTS.has(hostname) && !hostname.endsWith(".localhost") && !hostname.endsWith(".test")) {
    throw new Error(`E2E base URL (${baseURL}) is not a local host. The e2e tests only run against local dev servers.`)
}

export default defineConfig({
    testDir: "e2e",
    outputDir: ".e2e-results",
    // The tests share one dev server and backend; running them one at a time keeps them independent of its speed.
    workers: 1,
    fullyParallel: false,
    forbidOnly: Boolean(process.env.CI),
    // CI runners are slower and share their hardware; a test that passes on the second try is reported as flaky.
    retries: process.env.CI ? 1 : 0,
    // The dev server compiles pages on first visit, which can take several seconds each.
    timeout: 90_000,
    expect: { timeout: 15_000 },
    reporter: [["list"], ["html", { outputFolder: ".e2e-report", open: "never" }]],
    use: {
        baseURL,
        navigationTimeout: 45_000,
        trace: "retain-on-failure",
        screenshot: "only-on-failure"
    },
    projects: [
        { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
        // The cart drawer and header switch layout on small screens, so the cart flow also runs on a phone.
        { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /cart\.spec\.ts$/ }
    ]
})
