// What POST /api/subscribe answers; the newsletter form shows a message for each status.
export type NewsletterSubscription = {
    status: "subscribed" | "alreadySubscribed" | "rejoinEmailSent"
}
