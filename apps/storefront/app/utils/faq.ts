import type { SchemaNode } from "~/composables/shared/useStructuredData"
import type { InfoQuestion } from "~/types/info-page"

export type FaqTopic = {
    id: string
    title: string
    items: InfoQuestion[]
}

// The FAQ page content. The page island renders it and the page's FAQPage structured data is built from it,
// so the visible answers and the schema stay identical.
export const FAQ_TOPICS: FaqTopic[] = [
    {
        id: "orders-delivery",
        title: "Orders & delivery",
        items: [
            {
                question: "How long does it take to process an order?",
                answer: "Orders are usually processed within 1–2 business days. During sales and holidays it can take a little longer; we will let you know if your order is delayed."
            },
            {
                question: "How long does delivery take?",
                answer: "Standard delivery takes 5–7 business days for most domestic orders, and expedited delivery takes 2–3 business days. International delivery times depend on the destination."
            },
            {
                question: "Can I change my delivery address after ordering?",
                answer: "Yes, as long as the order has not been dispatched. Contact us as soon as possible with your order number and we will check the status."
            },
            {
                question: "Do you ship internationally?",
                answer: "Yes, to selected countries. Delivery times vary by destination and carrier, and you receive tracking details as soon as the parcel ships."
            },
            {
                question: "How do I track my order?",
                answer: "We email you a tracking link when your order is dispatched."
            }
        ]
    },
    {
        id: "payment",
        title: "Payment",
        items: [
            {
                question: "Which payment methods do you accept?",
                answer: "Visa, Mastercard, American Express, PayPal, Apple Pay and Google Pay."
            },
            {
                question: "Is my payment secure?",
                answer: "Payments are processed by trusted payment providers using industry-standard security. We never store your full card details."
            }
        ]
    },
    {
        id: "returns-exchanges",
        title: "Returns & refunds",
        items: [
            {
                question: "What is your return policy?",
                answer: "You can return eligible items within 30 days of delivery for a refund to your original payment method. Items must be unused and returned with their original packaging, tags and accessories. Final sale, personalized and perishable items can't be returned."
            },
            {
                question: "What should I do if my item arrives damaged?",
                answer: "Contact us within 48 hours of delivery with your order number and a few photos of the issue. We will arrange a replacement, return or refund."
            },
            {
                question: "Can I exchange an item for something else?",
                answer: "We don't swap items directly. Return the item for a refund and place a new order for the one you want, so you get it without waiting for the return."
            }
        ]
    },
    {
        id: "support",
        title: "Support",
        items: [
            {
                question: "How can I contact you?",
                answer: "Use the contact form, email or phone on our contact page. We reply on business days, usually within one business day."
            }
        ]
    }
]

export function createFaqSchema(topics: FaqTopic[], pageUrl: string): SchemaNode {
    return {
        "@type": "FAQPage",
        "@id": `${pageUrl}#faq`,
        mainEntity: topics.flatMap((topic) =>
            topic.items.map((item) => ({
                "@type": "Question",
                name: item.question,
                acceptedAnswer: { "@type": "Answer", text: item.answer }
            }))
        )
    }
}
