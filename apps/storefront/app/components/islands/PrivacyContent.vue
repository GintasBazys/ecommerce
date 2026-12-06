<script setup lang="ts">
import type { InfoPageSection } from "~/types/info-page"
import type { AppLocale } from "~/utils/locale"

import InfoPage from "~/components/Shared/InfoPage.vue"
import { useIslandLocale } from "~/composables/shared/useIslandLocale"
import { INFO_PAGES } from "~/utils/info-pages"
import { SUPPORT_EMAIL, SUPPORT_LOCATION } from "~/utils/support"

const { locale } = defineProps<{ locale: AppLocale }>()
useIslandLocale(locale)

const EFFECTIVE_DATE = "25 April 2026"

const sections: InfoPageSection[] = [
    { id: "controller", label: "Who we are" },
    { id: "data-we-collect", label: "Data we collect" },
    { id: "how-we-use-data", label: "How we use data" },
    { id: "legal-bases", label: "Legal bases" },
    { id: "cookies", label: "Cookies" },
    { id: "sharing", label: "Sharing" },
    { id: "forms-reviews", label: "Forms and reviews" },
    { id: "retention", label: "Retention" },
    { id: "transfers", label: "International transfers" },
    { id: "security", label: "Security" },
    { id: "your-rights", label: "Your rights" },
    { id: "complaints", label: "Complaints" },
    { id: "third-party-links", label: "Third-party links" },
    { id: "changes", label: "Changes" },
    { id: "contact", label: "Contact" }
]
const page = INFO_PAGES.privacy
</script>

<template>
    <InfoPage
        :page="page"
        :updated="EFFECTIVE_DATE"
        :sections="sections"
        :show-help="false"
    >
        <article class="richtext rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
            <p>
                This policy applies to our online store, customer accounts, orders, support requests, product reviews and related
                services.
            </p>

            <h2 id="controller">1. Who we are</h2>
            <p>
                <strong>Medusa Commerce</strong>, based in {{ SUPPORT_LOCATION }}, is the data controller for personal data processed
                through this store under the General Data Protection Regulation (GDPR) and other applicable data protection law. For
                questions about this policy or to exercise your rights, email <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a>.
            </p>

            <h2 id="data-we-collect">2. Data we collect</h2>
            <p>What we collect depends on how you use the store:</p>
            <ul>
                <li>
                    <strong>Account and checkout details:</strong> name, email address, phone number, billing and shipping addresses, and
                    other details needed to create an account, place an order or deliver it.
                </li>
                <li>
                    <strong>Order records:</strong> products purchased, cart contents, totals, shipping choices, delivery status, refunds
                    and related support history.
                </li>
                <li>
                    <strong>Payment information:</strong> payments are processed by our payment providers. We do not store full card
                    details.
                </li>
                <li><strong>Account data:</strong> saved addresses, sign-in details and order history.</li>
                <li>
                    <strong>Communications and technical data:</strong> what you send us through support, newsletter sign-ups or reviews,
                    plus IP address, browser and device type, referral source, pages viewed and cookie data needed to run and measure the
                    store.
                </li>
            </ul>

            <h2 id="how-we-use-data">3. How we use your data</h2>
            <ul>
                <li><strong>Running the store:</strong> sessions, your cart, and region and account preferences.</li>
                <li><strong>Fulfilling orders:</strong> confirming purchases, taking payment, arranging delivery and sending order updates.</li>
                <li><strong>Customer support:</strong> answering questions about delivery, returns, accounts and products.</li>
                <li><strong>Improving the store:</strong> understanding how the site is used to improve navigation, search and checkout.</li>
                <li><strong>Marketing:</strong> sending updates only when you asked for them or the law otherwise allows it.</li>
                <li><strong>Security:</strong> detecting fraud, spam, misuse and malicious activity.</li>
                <li><strong>Legal obligations:</strong> keeping records for tax, accounting, consumer protection and dispute handling.</li>
            </ul>

            <h2 id="legal-bases">4. Legal bases for processing</h2>
            <p>Where the GDPR applies, we rely on the following legal bases:</p>
            <div class="overflow-x-auto">
                <table>
                    <thead>
                        <tr>
                            <th scope="col">Purpose</th>
                            <th scope="col">Legal basis</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Accounts, carts, orders and delivery</td>
                            <td>Performance of a contract, or steps at your request before entering into one</td>
                        </tr>
                        <tr>
                            <td>Support requests and after-sales care</td>
                            <td>Performance of a contract and our legitimate interest in supporting customers</td>
                        </tr>
                        <tr>
                            <td>Financial, tax and compliance records</td>
                            <td>Compliance with a legal obligation</td>
                        </tr>
                        <tr>
                            <td>Preventing fraud, spam and misuse</td>
                            <td>Our legitimate interest in protecting the business, our customers and the store</td>
                        </tr>
                        <tr>
                            <td>Analytics and non-essential measurement</td>
                            <td>Consent, where required</td>
                        </tr>
                        <tr>
                            <td>Newsletters and promotional emails</td>
                            <td>Consent or, where the law allows, our legitimate interest in promoting our products</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <h2 id="cookies">5. Cookies and similar technologies</h2>
            <p>
                Essential cookies keep the store working. Analytics cookies are set only after you accept them in the cookie banner.
            </p>
            <div class="overflow-x-auto">
                <table>
                    <thead>
                        <tr>
                            <th scope="col">Category</th>
                            <th scope="col">Purpose</th>
                            <th scope="col">Examples</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Strictly necessary</td>
                            <td>Security and core store functions</td>
                            <td>Cart, sign-in session, region selection, checkout state, security preferences</td>
                        </tr>
                        <tr>
                            <td>Analytics</td>
                            <td>Understanding how visitors use the site, only with your consent</td>
                            <td>PostHog analytics, used to improve product discovery, navigation and checkout</td>
                        </tr>
                    </tbody>
                </table>
            </div>
            <p>You can change your choice at any time with the <strong>Cookie Settings</strong> link in the site footer.</p>

            <h2 id="sharing">6. Who we share data with</h2>
            <p>We do not sell personal data. We share it only where needed to run the business, with:</p>
            <ul>
                <li>commerce and hosting providers that run products, carts, orders and accounts;</li>
                <li>payment providers that authorize and process payments;</li>
                <li>delivery partners that ship orders and provide tracking;</li>
                <li>analytics, marketing and email tools, in line with your settings and the law;</li>
                <li>security and verification providers, including bot protection on public forms;</li>
                <li>authorities, advisers or other parties where the law requires it or to protect our rights and customers.</li>
            </ul>

            <h2 id="forms-reviews">7. Forms, reviews and messages</h2>
            <p>
                When you contact support, subscribe to emails or write a product review, we use what you send to reply, moderate
                submissions, improve our service and keep appropriate records. Public forms may use verification tools such as Cloudflare
                Turnstile to block spam and automated abuse; that data is used only for security.
            </p>

            <h2 id="retention">8. How long we keep data</h2>
            <p>We keep personal data only as long as needed for the purpose it was collected for, including support, orders, security and legal compliance.</p>
            <div class="overflow-x-auto">
                <table>
                    <thead>
                        <tr>
                            <th scope="col">Data</th>
                            <th scope="col">Retention</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr>
                            <td>Account profile</td>
                            <td>While your account is active, then for a reasonable period where needed for support, fraud prevention or legal claims</td>
                        </tr>
                        <tr>
                            <td>Orders and transactions</td>
                            <td>As long as needed to fulfil the order and meet accounting, tax, refund and consumer protection obligations</td>
                        </tr>
                        <tr>
                            <td>Support messages</td>
                            <td>As long as needed to handle the request and keep a reasonable support history</td>
                        </tr>
                        <tr>
                            <td>Reviews</td>
                            <td>While the review is published or needed for moderation, disputes or abuse prevention</td>
                        </tr>
                        <tr>
                            <td>Analytics and cookie data</td>
                            <td>According to the analytics provider's settings and your cookie choice</td>
                        </tr>
                        <tr>
                            <td>Security and verification logs</td>
                            <td>Only as long as needed to monitor abuse, investigate incidents and protect the store</td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <h2 id="transfers">9. International transfers</h2>
            <p>
                Some providers may process data outside your country. When they do, we rely on the safeguards required by law, such as
                contractual protections or other recognized transfer mechanisms.
            </p>

            <h2 id="security">10. Security</h2>
            <p>
                We use reasonable technical and organizational measures to protect personal data against unauthorized access, loss, misuse
                or disclosure. No online service is completely secure, so we cannot guarantee absolute security.
            </p>

            <h2 id="your-rights">11. Your rights</h2>
            <p>Depending on where you live and the law that applies, you can ask us to:</p>
            <ul>
                <li>give you access to your personal data;</li>
                <li>correct inaccurate data;</li>
                <li>delete your data;</li>
                <li>restrict or object to certain processing;</li>
                <li>provide your data in a portable format;</li>
                <li>stop processing that is based on consent, by withdrawing it.</li>
            </ul>
            <p>You can unsubscribe from marketing emails at any time using the link in the email or by contacting us.</p>

            <h2 id="complaints">12. Complaints</h2>
            <p>
                If you think we have not handled your data lawfully, please contact us first so we can try to resolve it. You also have the
                right to complain to the data protection authority where you live, work or where the issue occurred.
            </p>

            <h2 id="third-party-links">13. Third-party links</h2>
            <p>
                Our site may link to other websites and services. We are not responsible for their privacy practices; please read their
                policies before sharing personal data with them.
            </p>

            <h2 id="changes">14. Changes to this policy</h2>
            <p>
                We may update this policy to reflect changes to the store, our services, the law or our data practices. The current version
                is always published on this page with its effective date.
            </p>

            <h2 id="contact">15. Contact</h2>
            <p>
                For privacy questions or data protection requests, email <a :href="`mailto:${SUPPORT_EMAIL}`">{{ SUPPORT_EMAIL }}</a>.
                Medusa Commerce, {{ SUPPORT_LOCATION }}.
            </p>
        </article>
    </InfoPage>
</template>
