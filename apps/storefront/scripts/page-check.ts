// Quick local page check for agents and developers: opens pages of the running dev servers in headless
// Chromium, reports console errors, uncaught exceptions, failed requests and horizontal overflow, and saves
// screenshots to .page-check/ for a visual look. It is a smoke check for local work, not an e2e test suite,
// and it refuses to run against anything but a local host.
//
// Run from the repository root: pnpm check:pages [paths...] [--as guest|customer|admin] [--viewport desktop|mobile|both] [--headed] [--cookie-banner]
// Sign-in credentials come from PAGE_CHECK_* variables in apps/storefront/.env (see .env.example), which the
// script loads itself, so the values never have to be typed in a command or shown in its output.
// Exit codes: 0 all pages passed, 1 a page failed, 2 the check could not run (bad arguments, servers down,
// missing credentials, failed sign-in). Page problems are collected, never thrown, so anything thrown means 2;
// the site root is opened before any page is checked, so a server that is down is a setup failure.

import { existsSync, mkdirSync, rmSync } from "node:fs"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"

import { type Browser, type BrowserContext, chromium, devices, type Page } from "@playwright/test"

type Severity = "error" | "warning"
type ViewportName = "desktop" | "mobile"

// One login form: its path inside the site, the env variable prefix holding the credentials (<prefix>_EMAIL and
// <prefix>_PASSWORD), its fields, and what to wait for before typing.
type SignIn = {
    loginPath: string
    envPrefix: string
    emailField: string
    passwordField: string
    ready?: (page: Page) => Promise<unknown>
    hint: string
}

type Login = { form: SignIn; url: URL; email: string; password: string }

type RoleConfig = {
    site: "storefront" | "admin"
    defaultPaths: readonly string[]
    // Adds pages found on the site itself to the default run, starting from the page already open on the site root.
    discoverPaths?: (page: Page, root: URL) => Promise<string[]>
    signIn?: SignIn
}

type Findings = Record<Severity, string[]>
type PageResult = Findings & { url: string; viewport: ViewportName; status: number | null; seconds: number }
// What stays the same for every page of a run. loginPath is set for signed-in runs.
type Run = { firstParty: Set<string>; loginPath: string | null }

const STOREFRONT_ROOT = resolve(import.meta.dirname, "..")
const OUTPUT_DIR = join(STOREFRONT_ROOT, ".page-check")
const ENV_FILE = join(STOREFRONT_ROOT, ".env")
// The storefront dev server listens on 127.0.0.1 only (`nuxt dev --host 127.0.0.1`), and localhost may resolve to ::1.
const DEFAULT_STOREFRONT_URL = "http://127.0.0.1:3000"
const DEFAULT_ADMIN_URL = "http://localhost:9000/app"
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
            envPrefix: "PAGE_CHECK_CUSTOMER",
            // The sign-in page also has a password-reset form with an email field.
            emailField: 'form:has(input[autocomplete="current-password"]) input[autocomplete="email"]',
            passwordField: 'input[autocomplete="current-password"]',
            // The page is server-rendered: until Vue has mounted, Enter would submit the form natively as a GET,
            // putting the credentials in the URL.
            ready: (page) => page.waitForFunction(() => Boolean((document.querySelector("#__nuxt") as { __vue_app__?: unknown } | null)?.__vue_app__)),
            hint: "Check the PAGE_CHECK_CUSTOMER_* values, and that the local storefront uses Cloudflare's Turnstile test keys (real keys may ask headless browsers for a challenge)."
        }
    },
    admin: {
        site: "admin",
        defaultPaths: ["orders", "products", "customers"],
        signIn: {
            loginPath: "login",
            envPrefix: "PAGE_CHECK_ADMIN",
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
        throw new Error(`${name} is not set. Ask the developer to add it to apps/storefront/.env (see .env.example) and to create the account with the backend's seed-dev-users script.`)
    }

    return value
}

// A site root from configuration, with a trailing slash so paths resolve inside it (the admin lives under /app/).
function localRoot(name: string, value: string) {
    if (!URL.canParse(value)) {
        throw new Error(`${name} is not a valid URL: ${value}`)
    }

    const url = new URL(value.endsWith("/") ? value : `${value}/`)

    if (!LOCAL_HOSTS.has(url.hostname) && !url.hostname.endsWith(".localhost") && !url.hostname.endsWith(".test")) {
        throw new Error(`${name} (${url.origin}) is not a local host. This check only runs against local dev servers.`)
    }

    return url
}

// Resolves a path inside the site root and refuses anything that would leave it, such as a full URL.
function pageUrl(path: string, root: URL) {
    const url = new URL(path.replace(/^\/+/, ""), root)

    if (!url.href.startsWith(root.href)) {
        throw new Error(`${path} is not a page of ${root.href}. Pass paths, not URLs.`)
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

    const category = await firstLink("/category/")

    if (!category) {
        return []
    }

    await page.goto(pageUrl(category, root))
    const product = await firstLink("/product/")

    return product ? [category, product] : [category]
}

async function signIn(page: Page, { form, url, email, password }: Login) {
    try {
        await page.goto(url.href)
        await form.ready?.(page)
        await page.locator(form.emailField).fill(email)
        await page.locator(form.passwordField).fill(password)
        await page.locator(form.passwordField).press("Enter")
        await page.waitForURL((current) => current.pathname !== url.pathname, { timeout: LOGIN_TIMEOUT_MS })
    } catch (error) {
        // Keep what the login page showed, so a failed sign-in can be diagnosed without rerunning it headed.
        const screenshot = join(OUTPUT_DIR, "sign-in-failed.png")
        await page.screenshot({ path: screenshot, fullPage: true }).catch(() => undefined)
        const alerts = (await page.locator('[role="alert"]').allInnerTexts().catch(() => [])).map((text) => text.trim()).filter(Boolean)
        const cause = error instanceof Error ? error.message.split("\n")[0] : String(error)

        throw new Error([`sign-in did not finish (${cause}). ${form.hint}`, ...alerts.map((text) => `  page says: ${text}`), `  screenshot: ${screenshot}`].join("\n"), { cause: error })
    }
}

// Collects what goes wrong on a page under one rule: problems on the storefront or backend are errors, problems
// on other hosts are warnings (the page can rarely fix them), and Turnstile's own traffic is ignored. Console
// warnings rank one level lower than errors, except Vue warnings (hydration mismatches, missing props), which point
// at real bugs; so third-party console warnings are dropped.
function watchPage(page: Page, firstParty: Set<string>): Findings {
    const findings: Findings = { error: [], warning: [] }
    const add = (severity: Severity | null, message: string) => {
        if (severity) {
            findings[severity].push(message)
        }
    }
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

    page.on("console", (message) => {
        const text = message.text()

        if (IGNORED_CONSOLE.some((pattern) => pattern.test(text))) {
            return
        }

        // Messages without a source come from the page itself.
        const sourceSeverity = severityFor(message.location().url || page.url())
        const isVueWarning = text.includes("[Vue warn]") || /hydration/i.test(text)

        if (message.type() === "error") {
            add(sourceSeverity, `console error: ${text}`)
        } else if (message.type() === "warning" && sourceSeverity === "error") {
            add(isVueWarning ? "error" : "warning", `console warning: ${text}`)
        }
    })
    page.on("pageerror", (error) => {
        if (!IGNORED_EXCEPTIONS.some((pattern) => pattern.test(error.message))) {
            add("error", `uncaught exception: ${error.message}`)
        }
    })
    page.on("requestfailed", (request) => {
        const failure = request.failure()?.errorText ?? "failed"

        // Aborted requests are navigations and prefetches the page cancelled on purpose.
        if (!failure.includes("ERR_ABORTED")) {
            add(severityFor(request.url()), `request failed: ${request.method()} ${shortUrl(request.url())} (${failure})`)
        }
    })
    page.on("response", (response) => {
        const request = response.request()
        const isMainDocument = request.isNavigationRequest() && request.frame() === page.mainFrame()

        // The main document's status is reported by checkPage itself.
        if (response.status() >= 400 && !isMainDocument) {
            add(severityFor(response.url()), `HTTP ${response.status()}: ${request.method()} ${shortUrl(response.url())}`)
        }
    })

    return findings
}

async function checkPage(context: BrowserContext, url: string, viewport: ViewportName, run: Run): Promise<PageResult> {
    const page = await context.newPage()
    const findings = watchPage(page, run.firstParty)
    const { error: errors, warning: warnings } = findings
    const started = performance.now()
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

    // In a signed-in run, ending up on the login page means the session was lost, which would otherwise pass
    // silently while screenshotting the sign-in form.
    if (run.loginPath && new URL(page.url()).pathname === run.loginPath) {
        errors.push(`sent to the login page (${page.url()}): the signed-in session was lost`)
    } else if (page.url() !== url) {
        warnings.push(`ended on ${page.url()}`)
    }

    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth).catch(() => 0)

    if (overflow > 1) {
        errors.push(`page scrolls horizontally by ${overflow}px`)
    }

    await page.screenshot({ path: join(OUTPUT_DIR, `${viewport}-${slugFor(url)}.png`), fullPage: true }).catch(() => warnings.push("screenshot failed"))
    await page.close()

    return { url, viewport, status, seconds: (performance.now() - started) / 1000, ...findings }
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
        throw new Error(`--as must be guest, customer or admin, not "${values.as}".`)
    }

    if (!isViewportOption(values.viewport)) {
        throw new Error(`--viewport must be desktop, mobile or both, not "${values.viewport}".`)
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
        storefront: localRoot("PAGE_CHECK_BASE_URL", process.env.PAGE_CHECK_BASE_URL || DEFAULT_STOREFRONT_URL),
        admin: localRoot("PAGE_CHECK_ADMIN_URL", process.env.PAGE_CHECK_ADMIN_URL || DEFAULT_ADMIN_URL)
    }
    const role: RoleConfig = ROLES[options.role]
    const root = roots[role.site]
    // Everything that can be wrong with the input is checked before a browser starts.
    const login: Login | null = role.signIn
        ? {
              form: role.signIn,
              url: new URL(pageUrl(role.signIn.loginPath, root)),
              email: requireEnv(`${role.signIn.envPrefix}_EMAIL`),
              password: requireEnv(`${role.signIn.envPrefix}_PASSWORD`)
          }
        : null
    const run: Run = { firstParty: new Set([roots.storefront.origin, roots.admin.origin]), loginPath: login?.url.pathname ?? null }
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
        // Fails the run (exit 2) when the server is down, before any page is checked.
        await setupPage.goto(root.href)
        const discovered = requestedUrls.length ? [] : ((await role.discoverPaths?.(setupPage, root)) ?? [])

        if (login) {
            await signIn(setupPage, login)
        }

        const urls = requestedUrls.length ? requestedUrls : [...role.defaultPaths, ...discovered].map((path) => pageUrl(path, root))
        const storageState = await setup.storageState()
        await setup.close()

        for (const viewport of options.viewports) {
            const context = await browser.newContext({ ...VIEWPORTS[viewport], storageState })

            for (const url of urls) {
                const result = await checkPage(context, url, viewport, run)
                results.push(result)

                log(`${result.error.length ? "FAIL" : "ok  "} [${viewport}] ${url} (HTTP ${result.status ?? "-"}, ${result.seconds.toFixed(1)}s)`)

                for (const line of [...result.error, ...result.warning.map((warning) => `(warning) ${warning}`)]) {
                    log(`       ${line}`)
                }
            }

            await context.close()
        }
    } finally {
        await browser.close()
    }

    const failed = results.filter((result) => result.error.length).length
    log()
    log(`${results.length - failed}/${results.length} page checks passed. Screenshots: ${OUTPUT_DIR}`)
    process.exitCode = failed ? 1 : 0
}

await main().catch((error: unknown) => {
    process.stderr.write(`page-check: ${error instanceof Error ? error.message : String(error)}\n`)
    process.exitCode = 2
})
