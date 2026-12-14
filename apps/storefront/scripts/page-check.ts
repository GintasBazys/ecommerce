// Quick local page check for agents and developers: opens pages of the running dev servers in headless
// Chromium, reports console errors, uncaught exceptions, failed requests and horizontal overflow, and saves
// screenshots to .page-check/ for a visual look. It is a smoke check for local work, not an e2e test suite,
// and it refuses to run against anything but a local host.
//
// Run from the repository root: pnpm check:pages [paths...] [--as guest|customer|admin] [--viewport desktop|mobile|both] [--headed] [--cookie-banner]
// Sign-in credentials come from PAGE_CHECK_* variables in apps/storefront/.env (see .env.example), which the
// script loads itself, so the values never have to be typed in a command or shown in its output.
// Exit codes: 0 all pages passed, 1 a page failed, 2 the check could not run (bad arguments, setup, sign-in).

import { existsSync, mkdirSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"

import { type Browser, type BrowserContext, chromium, devices, type Page, type Request } from "playwright"

type Severity = "error" | "warning"
type ViewportName = "desktop" | "mobile"
type Credentials = { email: string; password: string }
type Report = (severity: Severity | null, message: string) => void

// One login form: its path inside the site, the env variables holding the credentials, and its fields.
// Signing in is done once the browser leaves the login path.
type SignIn = {
    loginPath: string
    emailVar: string
    passwordVar: string
    emailField: string
    passwordField: string
    hint: string
}

type RoleConfig = {
    site: "storefront" | "admin"
    defaultPaths: readonly string[]
    // Adds pages found on the site itself to the default run.
    discoverPaths?: (page: Page, root: URL) => Promise<string[]>
    signIn?: SignIn
}

type PageResult = { url: string; viewport: ViewportName; status: number | null; seconds: number; errors: string[]; warnings: string[] }

class PageCheckError extends Error {}

const STOREFRONT_ROOT = resolve(import.meta.dirname, "..")
const OUTPUT_DIR = join(STOREFRONT_ROOT, ".page-check")
const ENV_FILE = join(STOREFRONT_ROOT, ".env")
const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"])
const SETTLE_TIMEOUT_MS = 5_000
const LOGIN_TIMEOUT_MS = 30_000
const MAX_URL_LENGTH = 160

const VIEWPORTS: Record<ViewportName, Parameters<Browser["newContext"]>[0]> = {
    desktop: { viewport: { width: 1440, height: 900 } },
    mobile: devices["iPhone 13"]
}

const ROLES = {
    guest: {
        site: "storefront",
        defaultPaths: ["/", "/search", "/cart", "/checkout", "/signin", "/register", "/contact", "/blog", "/faq", "/special-offers"],
        discoverPaths: discoverCatalogPaths
    },
    customer: {
        site: "storefront",
        defaultPaths: ["/account", "/account/orders", "/account/profile", "/account/address", "/account/wishlist"],
        signIn: {
            loginPath: "signin",
            emailVar: "PAGE_CHECK_CUSTOMER_EMAIL",
            passwordVar: "PAGE_CHECK_CUSTOMER_PASSWORD",
            // The sign-in page also has a password-reset form with an email field.
            emailField: 'form:has(input[autocomplete="current-password"]) input[autocomplete="email"]',
            passwordField: 'input[autocomplete="current-password"]',
            hint: "Check the PAGE_CHECK_CUSTOMER_* values, and that the local storefront uses Cloudflare's Turnstile test keys (real keys may ask headless browsers for a challenge)."
        }
    },
    admin: {
        site: "admin",
        defaultPaths: ["orders", "products", "customers"],
        signIn: {
            loginPath: "login",
            emailVar: "PAGE_CHECK_ADMIN_EMAIL",
            passwordVar: "PAGE_CHECK_ADMIN_PASSWORD",
            emailField: 'input[name="email"]',
            passwordField: 'input[name="password"]',
            hint: "Check the PAGE_CHECK_ADMIN_* values and that the backend is running."
        }
    }
} satisfies Record<string, RoleConfig>

type Role = keyof typeof ROLES

// Console noise from the dev servers rather than the page. The Medusa admin's Vite HMR socket uses a random port
// that Docker does not publish, so it always fails locally. "Failed to load resource" repeats what the request
// handlers already report with the URL.
const IGNORED_CONSOLE = [
    /\[vite\]/i,
    /Download the Vue Devtools/i,
    /<Suspense> is an experimental feature/i,
    /WebSocket connection to 'ws:\/\/[^']+\?token=[^']*' failed/,
    /^Failed to load resource/
]
const IGNORED_EXCEPTIONS = [/^WebSocket closed without opened\.?$/]
// The Turnstile widget's own traffic, which fails in headless browsers by design and says nothing about the page.
const IGNORED_HOSTS = /(^|\.)challenges\.cloudflare\.com$/

const isRole = (value: string): value is Role => Object.hasOwn(ROLES, value)
const isViewportOption = (value: string): value is ViewportName | "both" => value === "both" || Object.hasOwn(VIEWPORTS, value)
const shortUrl = (value: string) => (value.length > MAX_URL_LENGTH ? `${value.slice(0, MAX_URL_LENGTH)}…` : value)

function log(line = "") {
    process.stdout.write(`${line}\n`)
}

function requireEnv(name: string) {
    const value = process.env[name]

    if (!value) {
        throw new PageCheckError(`${name} is not set. Add it to apps/storefront/.env (see .env.example) and create the account with the backend's seed-dev-users script.`)
    }

    return value
}

// A site root from configuration, with a trailing slash so paths resolve inside it (the admin lives under /app/).
function localRoot(name: string, value: string) {
    if (!URL.canParse(value)) {
        throw new PageCheckError(`${name} is not a valid URL: ${value}`)
    }

    const url = new URL(value.endsWith("/") ? value : `${value}/`)

    if (!LOCAL_HOSTS.has(url.hostname) && !url.hostname.endsWith(".localhost") && !url.hostname.endsWith(".test")) {
        throw new PageCheckError(`${name} (${url.origin}) is not a local host. This check only runs against local dev servers.`)
    }

    return url
}

// Resolves a path inside the site root and refuses anything that would leave it, such as a full URL.
function pageUrl(path: string, root: URL) {
    const url = new URL(path.replace(/^\/+/, ""), root)

    if (!url.href.startsWith(root.href)) {
        throw new PageCheckError(`${path} is not a page of ${root.href}. Pass paths, not URLs.`)
    }

    return url.href
}

function slugFor(url: string) {
    const { pathname, search } = new URL(url)

    return `${pathname}${search}`.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "home"
}

async function settle(page: Page) {
    // The dev server keeps an HMR socket open, so network idle is a best effort, not a requirement.
    await page.waitForLoadState("networkidle", { timeout: SETTLE_TIMEOUT_MS }).catch(() => undefined)
}

// Finds a category on the home page and a product in that category, so the default run covers both
// templates without hard-coding catalog slugs.
async function discoverCatalogPaths(page: Page, root: URL) {
    const firstLink = async (prefix: string) => {
        await settle(page)

        return page.locator(`a[href^="${prefix}"]`).first().getAttribute("href", { timeout: 2_000 }).catch(() => null)
    }

    await page.goto(root.href)
    const category = await firstLink("/category/")

    if (!category) {
        return []
    }

    await page.goto(pageUrl(category, root))
    const product = await firstLink("/product/")

    return product ? [category, product] : [category]
}

async function signIn(page: Page, root: URL, form: SignIn, credentials: Credentials) {
    const loginUrl = pageUrl(form.loginPath, root)
    await page.goto(loginUrl)
    // Submitting before hydration would send the form natively and reload the page.
    await settle(page)

    await page.locator(form.emailField).fill(credentials.email)
    await page.locator(form.passwordField).fill(credentials.password)
    await page.locator(form.passwordField).press("Enter")

    try {
        await page.waitForURL((url) => url.href !== loginUrl, { timeout: LOGIN_TIMEOUT_MS })
    } catch {
        // Keep what the login page showed, so a failed sign-in can be diagnosed without rerunning it headed.
        const screenshot = join(OUTPUT_DIR, "sign-in-failed.png")
        await page.screenshot({ path: screenshot, fullPage: true }).catch(() => undefined)
        const alerts = (await page.locator('[role="alert"]').allInnerTexts().catch(() => [])).map((text) => text.trim()).filter(Boolean)

        throw new PageCheckError([`sign-in did not finish (still on ${page.url()}). ${form.hint}`, ...alerts.map((text) => `  page says: ${text}`), `  screenshot: ${screenshot}`].join("\n"))
    }
}

// Wires the page's events to one severity rule: problems on the storefront or backend are errors, problems on
// other hosts are warnings (the page can rarely fix them), and Turnstile's own traffic is ignored.
function watchPage(page: Page, firstParty: Set<string>, report: Report) {
    const severityFor = (resource: string): Severity | null => {
        if (!URL.canParse(resource)) {
            return "error"
        }

        const { hostname, origin } = new URL(resource)

        if (IGNORED_HOSTS.test(hostname)) {
            return null
        }

        return firstParty.has(origin) ? "error" : "warning"
    }
    const isMainDocument = (request: Request) => request.isNavigationRequest() && request.frame() === page.mainFrame()

    page.on("console", (message) => {
        const text = message.text()

        if (IGNORED_CONSOLE.some((pattern) => pattern.test(text))) {
            return
        }

        // Messages without a source come from the page itself.
        const severity = severityFor(message.location().url || page.url())

        if (message.type() === "error") {
            report(severity, `console error: ${text}`)
        } else if (message.type() === "warning") {
            // Vue warnings (hydration mismatches, missing props) point at real bugs; other warnings rank one lower.
            const isVueWarning = text.includes("[Vue warn]") || /hydration/i.test(text)
            report(isVueWarning ? severity : severity === "error" ? "warning" : null, `console warning: ${text}`)
        }
    })
    page.on("pageerror", (error) => {
        if (!IGNORED_EXCEPTIONS.some((pattern) => pattern.test(error.message))) {
            report("error", `uncaught exception: ${error.message}`)
        }
    })
    page.on("requestfailed", (request) => {
        const failure = request.failure()?.errorText ?? "failed"

        // Aborted requests are navigations and prefetches the page cancelled on purpose.
        if (!failure.includes("ERR_ABORTED")) {
            report(severityFor(request.url()), `request failed: ${request.method()} ${shortUrl(request.url())} (${failure})`)
        }
    })
    page.on("response", (response) => {
        // The main document's status is reported by checkPage itself.
        if (response.status() >= 400 && !isMainDocument(response.request())) {
            report(severityFor(response.url()), `HTTP ${response.status()}: ${response.request().method()} ${shortUrl(response.url())}`)
        }
    })
}

async function checkPage(context: BrowserContext, url: string, viewport: ViewportName, firstParty: Set<string>): Promise<PageResult> {
    const page = await context.newPage()
    const errors: string[] = []
    const warnings: string[] = []
    const started = performance.now()
    let status: number | null = null

    watchPage(page, firstParty, (severity, message) => {
        if (severity) {
            ;(severity === "error" ? errors : warnings).push(message)
        }
    })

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
        warnings.push(`ended on ${page.url()}`)
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0)

    if (overflow > 1) {
        errors.push(`page scrolls horizontally by ${overflow}px`)
    }

    await page.screenshot({ path: join(OUTPUT_DIR, `${viewport}-${slugFor(url)}.png`), fullPage: true }).catch(() => warnings.push("screenshot failed"))
    await page.close()

    return { url, viewport, status, seconds: (performance.now() - started) / 1000, errors, warnings }
}

function parseOptions() {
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

    if (!isRole(values.as)) {
        throw new PageCheckError(`--as must be guest, customer or admin, not "${values.as}".`)
    }

    if (!isViewportOption(values.viewport)) {
        throw new PageCheckError(`--viewport must be desktop, mobile or both, not "${values.viewport}".`)
    }

    const viewports: ViewportName[] = values.viewport === "both" ? ["desktop", "mobile"] : [values.viewport]

    return { help: values.help, role: values.as, viewports, headed: values.headed, cookieBanner: values["cookie-banner"], paths: positionals }
}

async function main() {
    if (existsSync(ENV_FILE)) {
        process.loadEnvFile(ENV_FILE)
    }

    const options = parseOptions()

    if (options.help) {
        log("Usage: pnpm check:pages [paths...] [--as guest|customer|admin] [--viewport desktop|mobile|both] [--headed] [--cookie-banner]")
        log("Paths are relative to the storefront (or to the admin with --as admin); without paths a default set is checked.")
        log('The cookie banner is pre-answered with "declined" (no analytics) unless --cookie-banner is passed.')
        return
    }

    const roots = {
        storefront: localRoot("PAGE_CHECK_BASE_URL", process.env.PAGE_CHECK_BASE_URL || "http://127.0.0.1:3000"),
        admin: localRoot("PAGE_CHECK_ADMIN_URL", process.env.PAGE_CHECK_ADMIN_URL || "http://localhost:9000/app")
    }
    const role: RoleConfig = ROLES[options.role]
    const root = roots[role.site]
    const firstParty = new Set([roots.storefront.origin, roots.admin.origin])
    // Everything that can be wrong with the input is checked before a browser starts.
    const credentials = role.signIn && { email: requireEnv(role.signIn.emailVar), password: requireEnv(role.signIn.passwordVar) }
    const requestedUrls = options.paths.map((path) => pageUrl(path, root))

    rmSync(OUTPUT_DIR, { recursive: true, force: true })
    mkdirSync(OUTPUT_DIR, { recursive: true })

    const browser = await chromium.launch({ headless: !options.headed })
    const results: PageResult[] = []

    try {
        // Sign in and discover pages once; every viewport then starts from the same cookies and storage.
        const setup = await browser.newContext()

        if (!options.cookieBanner) {
            // Answering the consent banner up front keeps it out of screenshots and keeps analytics off.
            await setup.addCookies([{ name: "cookie_consent", value: "declined", url: roots.storefront.href }])
        }

        const setupPage = await setup.newPage()

        if (role.signIn && credentials) {
            await signIn(setupPage, root, role.signIn, credentials)
        }

        const urls = requestedUrls.length ? requestedUrls : [...role.defaultPaths, ...((await role.discoverPaths?.(setupPage, root)) ?? [])].map((path) => pageUrl(path, root))
        const storageState = await setup.storageState()
        await setup.close()

        for (const viewport of options.viewports) {
            const context = await browser.newContext({ ...VIEWPORTS[viewport], storageState })

            for (const url of urls) {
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

    const failed = results.filter((result) => result.errors.length).length
    log()
    log(`${results.length - failed}/${results.length} page checks passed. Screenshots: ${OUTPUT_DIR}`)
    process.exitCode = failed ? 1 : 0
}

await main().catch((error: unknown) => {
    if (!(error instanceof PageCheckError)) {
        throw error
    }

    process.stderr.write(`page-check: ${error.message}\n`)
    process.exitCode = 2
})
