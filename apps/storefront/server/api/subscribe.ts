import { createHash } from "node:crypto"

import { requireTurnstile } from "#server/utils/turnstile"
import { API_ERROR_MESSAGES } from "~~/shared/api-errors"
import { isValidEmail, toTrimmedString } from "~~/shared/validation"

type MailchimpErrorResponse = {
    title?: string
}

const SUCCESS_MESSAGE = "Almost done: check your inbox and confirm your subscription."
const FAILURE_MESSAGE = "We couldn't subscribe this email. Please try again."

// Adds the email to the Mailchimp audience with double opt-in: new contacts are created as "pending"
// and Mailchimp emails them a confirmation link, so nobody is subscribed without consenting (GDPR).
// The upsert leaves existing contacts unchanged and answers the same way, so the response does not
// reveal whether an address is already on the list.
export default defineEventHandler(async (event) => {
    const body = await readBody<{ email?: unknown; turnstileToken?: unknown }>(event)
    const email = toTrimmedString(body?.email).toLowerCase()

    if (!isValidEmail(email) || email.length > 254) {
        throw createError({ statusCode: 400, statusMessage: "Enter a valid email address to subscribe." })
    }

    const config = useRuntimeConfig(event)
    // Unset at build time, these are undefined at runtime despite their `string` type.
    const apiKey = config.secret.mailchimpApiKey || ""
    const audienceId = config.secret.mailchimpAudienceId || ""
    const dc = apiKey.split("-")[1]

    if (!apiKey || !audienceId || !dc) {
        throw createError({ statusCode: 500, statusMessage: API_ERROR_MESSAGES.generic })
    }

    await requireTurnstile(event, body?.turnstileToken, "newsletter")

    const subscriberHash = createHash("md5").update(email).digest("hex")
    const url = `https://${dc}.api.mailchimp.com/3.0/lists/${encodeURIComponent(audienceId)}/members/${subscriberHash}`

    const response = await $fetch
        .raw<MailchimpErrorResponse>(url, {
            method: "PUT",
            headers: {
                Authorization: `Basic ${Buffer.from(`anystring:${apiKey}`).toString("base64")}`,
                "Content-Type": "application/json"
            },
            body: {
                email_address: email,
                status_if_new: "pending"
            },
            ignoreResponseError: true
        })
        .catch((error: unknown) => {
            console.error("Subscription failed", error)
            throw createError({ statusCode: 502, statusMessage: API_ERROR_MESSAGES.generic })
        })

    if (response.status < 200 || response.status >= 300) {
        console.error("Mailchimp subscription failed", { status: response.status, title: response._data?.title })
        throw createError({ statusCode: 400, statusMessage: FAILURE_MESSAGE })
    }

    return { success: true, message: SUCCESS_MESSAGE }
})
