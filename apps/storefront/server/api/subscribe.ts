import { createHash } from "node:crypto"

import type { NewsletterSubscription } from "~~/shared/newsletter"

import { serverFailure, customerError } from "#server/utils/errors"
import { requireTurnstile } from "#server/utils/turnstile"
import { isValidEmail, toTrimmedString } from "~~/shared/validation"

type MailchimpMemberResponse = {
    status?: string
    title?: string
}

type MailchimpMemberBody = {
    email_address: string
    status: "subscribed" | "pending"
    status_if_new?: "subscribed"
}

// Adds the email to the Mailchimp audience as subscribed. Submitting the form is the shopper's consent, so there
// is no confirmation email (the API ignores the audience's double opt-in setting). A shopper already on the list
// is told so. Mailchimp does not let the API put back a contact who unsubscribed or bounced ("Member In
// Compliance State"); for them it sends its own email with a link to rejoin.
export default defineEventHandler(async (event): Promise<NewsletterSubscription> => {
    const body = await readBody<{ email?: unknown; turnstileToken?: unknown }>(event)
    const email = toTrimmedString(body?.email).toLowerCase()

    if (!isValidEmail(email) || email.length > 254) {
        throw customerError(400, "api.newsletter.invalidEmail")
    }

    const config = useRuntimeConfig(event)
    const apiKey = config.mailchimpApiKey
    const audienceId = config.mailchimpAudienceId
    const dc = apiKey.split("-")[1]

    if (!apiKey || !audienceId || !dc) {
        throw serverFailure(500, "Mailchimp subscription is not configured")
    }

    await requireTurnstile(event, body?.turnstileToken, "newsletter")

    const subscriberHash = createHash("md5").update(email).digest("hex")
    const url = `https://${dc}.api.mailchimp.com/3.0/lists/${encodeURIComponent(audienceId)}/members/${subscriberHash}`
    const authorization = `Basic ${Buffer.from(`anystring:${apiKey}`).toString("base64")}`

    const member = (method: "GET" | "PUT", memberBody?: MailchimpMemberBody) =>
        $fetch
            .raw<MailchimpMemberResponse>(url, {
                method,
                headers: { Authorization: authorization, "Content-Type": "application/json" },
                body: memberBody,
                ignoreResponseError: true
            })
            .catch((error: unknown) => {
                throw serverFailure(502, "Subscription failed", error)
            })

    const existing = await member("GET")
    if (existing.status === 200 && existing._data?.status === "subscribed") {
        return { status: "alreadySubscribed" }
    }

    let response = await member("PUT", { email_address: email, status: "subscribed", status_if_new: "subscribed" })
    if (isSuccess(response.status)) {
        return { status: "subscribed" }
    }

    if (response.status === 400 && response._data?.title === "Member In Compliance State") {
        response = await member("PUT", { email_address: email, status: "pending" })
        if (isSuccess(response.status)) {
            return { status: "rejoinEmailSent" }
        }
    }

    throw serverFailure(502, "Mailchimp subscription failed", { status: response.status, title: response._data?.title })
})

function isSuccess(status: number): boolean {
    return status >= 200 && status < 300
}
