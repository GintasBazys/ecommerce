// Quick local page check for agents and developers: opens pages of the running dev servers in headless
// Chromium, reports console errors, uncaught exceptions, failed requests and horizontal overflow, and saves
// screenshots to .page-check/ for a visual look. It is a smoke check for local work, not an e2e test suite,
// and it refuses to run against anything but a local host.
//
// Run from the repository root: pnpm check:pages [paths...] [--as guest|customer|admin] [--viewport desktop|mobile|both] [--headed] [--cookie-banner]
// Sign-in credentials come from PAGE_CHECK_* variables in apps/storefront/.env (see .env.example), which the
// script loads itself, so the values never have to be typed in a command or shown in its output.

import { existsSync, mkdirSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"

import { type Browser, type BrowserContext, chromium, devices, type Page } from "playwright"

type Role = "guest" | "customer" | "admin"
type ViewportName = "desktop" | "mobile"

type PageResult = {
    url: string
    viewport: ViewportName
    status: number | null
    seconds: number
    errors: string[]
    warnings: string[]
}

const STOREFRONT_ROOT = resolve(import.meta.dirname, "..")
const OUTPUT_DIR = join(STOREFRONT_ROOT, ".page-check")
const ENV_FILE = join(STOREFRONT_ROOT, ".env")
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])
const SETTLE_TIMEOUT_MS = 5_000
const LOGIN_TIMEOUT_MS = 30_000

const GUEST_PATHS = ["/", "/search", "/cart", "/checkout", "/signin", "/register", "/contact", "/blog", "/faq", "/special-offers"]
const CUSTOMER_PATHS = ["/account", "/account/orders", "/account/profile", "/account/address", "/account/wishlist"]
const ADMIN_PATHS = ["/orders", "/products", "/customers"]

const VIEWPORTS: Record<ViewportName, Parameters<Browser["newContext"]>[0]> = {
    desktop: { viewport: { width: 1440, height: 900 } },
    mobile: devices["iPhone 13"]
}

// Console messages and exceptions that are dev-server noise rather than page problems. The Medusa admin's
// Vite HMR socket uses a random port that Docker does not publish, so it always fails to connect locally.
const VITE_HMR_SOCKET = /WebSocket connection to 'ws:\/\/[^']+\?token=[^']*' failed/
const IGNORED_CONSOLE = [/\[vite\]/i, /Download the Vue Devtools/i, /<Suspense> is an experimental feature/i, VITE_HMR_SOCKET]
const IGNORED_EXCEPTIONS = [/^WebSocket closed without opened\.?$/]
// The Turnstile widget's own traffic, which fails in headless browsers by design and says nothing about the page.
const IGNORED_HOSTS = /(^|\.)challenges\.cloudflare\.com$/
const MAX_URL_LENGTH = 160

function log(line = "") {
    process.stdout.write(`${line}\n`)
}

function fail(message: string): never {
    process.stderr.write(`page-check: ${message}\n`)
    process.exit(2)
}

function isLocalUrl(value: string) {
    const { hostname } = new URL(value)

    return LOCAL_HOSTS.has(hostname) || hostname.endsWith(".localhost") || hostname.endsWith(".test")
}

function requireEnv(name: string) {
    const value = process.env[name]

    if (!value) {
        fail(`${name} is not set. Add it to apps/storefront/.env (see .env.example) and create the account with the backend's seed-dev-users script.`)
    }

    return value
}

function shortUrl(value: string) {
    return value.length > MAX_URL_LENGTH ? `${value.slice(0, MAX_URL_LENGTH)}…` : value
}

function isIgnoredHost(value: string) {
    return URL.canParse(value) && IGNORED_HOSTS.test(new URL(value).hostname)
}

function slugFor(url: string) {
    const { pathname, search } = new URL(url)
    const slug = `${pathname}${search}`.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")

    return slug || "home"
}

async function settle(page: Page) {
    // The dev server keeps an HMR socket open, so network idle is a best effort, not a requirement.
    await page.waitForLoadState("networkidle", { timeout: SETTLE_TIMEOUT_MS }).catch(() => undefined)
}

// Saves what the sign-in page showed (screenshot and any alert text) before stopping, so a failed sign-in
// can be diagnosed without rerunning it headed.
async function signInFailed(page: Page, role: Role, hint: string): Promise<never> {
    const screenshot = join(OUTPUT_DIR, `${role}-sign-in-failed.png`)
    await page.screenshot({ path: screenshot, fullPage: true }).catch(() => undefined)

    const alerts = (await page.locator('[role="alert"], [aria-live="assertive"], [aria-invalid="true"] ~ *').allInnerTexts().catch(() => []))
        .map((text) => text.trim())
        .filter(Boolean)

    fail([`${role} sign-in did not finish (still on ${page.url()}). ${hint}`, ...alerts.map((text) => `  page says: ${text}`), `  screenshot: ${screenshot}`].join("\n"))
}

async function signInCustomer(context: BrowserContext, baseUrl: string) {
    const page = await context.newPage()
    await page.goto(new URL("/signin", baseUrl).href)
    // Submitting before hydration would send the form natively and reload the page.
    await settle(page)

    const form = page.locator("form", { has: page.locator('input[autocomplete="current-password"]') })
    await form.locator('input[autocomplete="email"]').fill(requireEnv("PAGE_CHECK_CUSTOMER_EMAIL"))
    await form.locator('input[autocomplete="current-password"]').fill(requireEnv("PAGE_CHECK_CUSTOMER_PASSWORD"))
    await form.locator('button[type="submit"]').click()

    try {
        await page.waitForURL((url) => url.pathname !== "/signin", { timeout: LOGIN_TIMEOUT_MS })
    } catch {
        await signInFailed(
            page,
            "customer",
            "Check the PAGE_CHECK_CUSTOMER_* values, and that the local storefront uses Cloudflare's Turnstile test keys (real keys may ask headless browsers for a challenge)."
        )
    }

    await page.close()
}

async function signInAdmin(context: BrowserContext, adminUrl: string) {
    const page = await context.newPage()
    await page.goto(`${adminUrl}/login`)
    await settle(page)
    await page.locator('input[name="email"]').fill(requireEnv("PAGE_CHECK_ADMIN_EMAIL"))
    await page.locator('input[name="password"]').fill(requireEnv("PAGE_CHECK_ADMIN_PASSWORD"))
    await page.locator('button[type="submit"]').click()

    try {
        await page.waitForURL((url) => !url.pathname.endsWith("/login"), { timeout: LOGIN_TIMEOUT_MS })
    } catch {
        await signInFailed(page, "admin", "Check the PAGE_CHECK_ADMIN_* values and that the backend is running.")
    }

    await page.close()
}

// Finds a category on the home page and a product in that category, so the default run covers both
// templates without hard-coding catalog slugs.
async function discoverCatalogPaths(browser: Browser, baseUrl: string) {
    const context = await browser.newContext(VIEWPORTS.desktop)
    const page = await context.newPage()
    const paths: string[] = []

    async function firstLink(prefix: string) {
        await settle(page)

        return page.locator(`a[href^="${prefix}"]`).first().getAttribute("href", { timeout: 2_000 }).catch(() => null)
    }

    await page.goto(baseUrl)
    const category = await firstLink("/category/")

    if (category) {
        paths.push(category)
        await page.goto(new URL(category, baseUrl).href)
    }

    const product = await firstLink("/product/")

    if (product) {
        paths.push(product)
    }

    await context.close()

    return paths
}

// First-party origins are the storefront and the backend. Problems elsewhere (Turnstile, Stripe, image CDNs)
// are reported as warnings, since the page itself can rarely fix them.
async function checkPage(context: BrowserContext, url: string, viewport: ViewportName, firstParty: Set<string>): Promise<PageResult> {
    const page = await context.newPage()
    const errors: string[] = []
    const warnings: string[] = []
    const started = performance.now()
    const isFirstParty = (value: string) => URL.canParse(value) && firstParty.has(new URL(value).origin)

    page.on("console", (message) => {
        const text = message.text()
        const source = message.location().url

        // Third-party frames such as the Turnstile widget log their own internals.
        if ((source && !isFirstParty(source)) || IGNORED_CONSOLE.some((pattern) => pattern.test(text))) {
            return
        }

        if (message.type() === "error") {
            errors.push(`console error: ${text}`)
        } else if (message.type() === "warning") {
            // Vue warnings (hydration mismatches, missing props) point at real bugs in dev builds.
            const target = text.includes("[Vue warn]") || /hydration/i.test(text) ? errors : warnings
            target.push(`console warning: ${text}`)
        }
    })
    page.on("pageerror", (error) => {
        if (!IGNORED_EXCEPTIONS.some((pattern) => pattern.test(error.message))) {
            errors.push(`uncaught exception: ${error.message}`)
        }
    })
    page.on("requestfailed", (request) => {
        const failure = request.failure()?.errorText ?? "failed"

        // Aborted requests are navigations and prefetches the page cancelled on purpose.
        if (!failure.includes("ERR_ABORTED") && !isIgnoredHost(request.url())) {
            const target = isFirstParty(request.url()) ? errors : warnings
            target.push(`request failed: ${request.method()} ${shortUrl(request.url())} (${failure})`)
        }
    })
    page.on("response", (response) => {
        const responseUrl = response.url()

        if (response.status() >= 400 && responseUrl !== url && !isIgnoredHost(responseUrl)) {
            const target = isFirstParty(responseUrl) ? errors : warnings
            target.push(`HTTP ${response.status()}: ${response.request().method()} ${shortUrl(responseUrl)}`)
        }
    })

    let status: number | null = null

    try {
        const response = await page.goto(url, { waitUntil: "load" })
        status = response?.status() ?? null
        await settle(page)
    } catch (error) {
        errors.push(`navigation failed: ${error instanceof Error ? error.message : String(error)}`)
    }

    if (status !== null && status >= 400) {
        errors.push(`page responded with HTTP ${status}`)
    }

    if (page.url() !== url) {
        warnings.push(`redirected to ${page.url()}`)
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0)

    if (overflow > 1) {
        errors.push(`page scrolls horizontally by ${overflow}px`)
    }

    await page.screenshot({ path: join(OUTPUT_DIR, `${viewport}-${slugFor(url)}.png`), fullPage: true }).catch(() => warnings.push("screenshot failed"))
    await page.close()

    return { url, viewport, status, seconds: (performance.now() - started) / 1000, errors, warnings }
}

async function main() {
    if (existsSync(ENV_FILE)) {
        process.loadEnvFile(ENV_FILE)
    }

    const { values, positionals } = parseArgs({
        allowPositionals: true,
        options: {
            as: { type: "string", default: "guest" },
            viewport: { type: "string", default: "both" },
            headed: { type: "boolean", default: false },
            "cookie-banner": { type: "boolean", default: false },
            help: { type: "boolean", short: "h", default: false }
        }
    })

    if (values.help) {
        log("Usage: pnpm check:pages [paths...] [--as guest|customer|admin] [--viewport desktop|mobile|both] [--headed] [--cookie-banner]")
        log("Paths are relative to the storefront (or to the admin with --as admin); without paths a default set is checked.")
        log("The cookie banner is pre-answered with \"declined\" (no analytics) unless --cookie-banner is passed.")
        return
    }

    const role = values.as as Role

    if (!["guest", "customer", "admin"].includes(role)) {
        fail(`--as must be guest, customer or admin, not "${values.as}".`)
    }

    if (!["desktop", "mobile", "both"].includes(values.viewport)) {
        fail(`--viewport must be desktop, mobile or both, not "${values.viewport}".`)
    }

    const baseUrl = process.env.PAGE_CHECK_BASE_URL || "http://127.0.0.1:3000"
    const adminUrl = (process.env.PAGE_CHECK_ADMIN_URL || "http://localhost:9000/app").replace(/\/$/, "")

    for (const url of [baseUrl, adminUrl]) {
        if (!isLocalUrl(url)) {
            fail(`${url} is not a local host. This check only runs against local dev servers.`)
        }
    }

    const viewports: ViewportName[] = values.viewport === "both" ? ["desktop", "mobile"] : [values.viewport as ViewportName]
    const firstParty = new Set([new URL(baseUrl).origin, new URL(adminUrl).origin])

    rmSync(OUTPUT_DIR, { recursive: true, force: true })
    mkdirSync(OUTPUT_DIR, { recursive: true })

    const browser = await chromium.launch({ headless: !values.headed })
    const results: PageResult[] = []

    try {
        let paths = positionals

        if (!paths.length) {
            paths = role === "admin" ? ADMIN_PATHS : role === "customer" ? CUSTOMER_PATHS : [...GUEST_PATHS, ...(await discoverCatalogPaths(browser, baseUrl))]
        }

        for (const viewport of viewports) {
            const context = await browser.newContext(VIEWPORTS[viewport])

            // Answering the consent banner up front keeps it out of screenshots and keeps analytics off.
            if (!values["cookie-banner"]) {
                await context.addCookies([{ name: "cookie_consent", value: "declined", url: baseUrl }])
            }

            if (role === "customer") {
                await signInCustomer(context, baseUrl)
            } else if (role === "admin") {
                await signInAdmin(context, adminUrl)
            }

            for (const path of paths) {
                const url = role === "admin" ? `${adminUrl}/${path.replace(/^\//, "")}` : new URL(path, baseUrl).href
                const result = await checkPage(context, url, viewport, firstParty)
                results.push(result)

                log(`${result.errors.length ? "FAIL" : "ok  "} [${viewport}] ${url} (HTTP ${result.status ?? "-"}, ${result.seconds.toFixed(1)}s)`)

                for (const line of [...result.errors, ...result.warnings.map((warning) => `(warning) ${warning}`)]) {
                    log(`       ${line}`)
                }
            }

            await context.close()
        }
    } finally {
        await browser.close()
    }

    const failed = results.filter((result) => result.errors.length)
    log()
    log(`${results.length - failed.length}/${results.length} page checks passed. Screenshots: ${OUTPUT_DIR}`)
    process.exitCode = failed.length ? 1 : 0
}

await main()
