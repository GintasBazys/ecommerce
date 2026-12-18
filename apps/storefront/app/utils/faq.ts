import type { SchemaNode } from "~/composables/shared/useStructuredData"
import type { InfoQuestion } from "~/types/info-page"
import type { ShopLocale } from "~~/shared/locales"

export type FaqTopic = {
    id: string
    title: string
    items: InfoQuestion[]
}

// The FAQ page content in each language. The page island renders it and the page's FAQPage structured data is
// built from it, so the visible answers and the schema stay identical. Topic ids are the in-page anchors and
// are the same in every language.
const FAQ_TOPICS_EN: FaqTopic[] = [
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

const FAQ_TOPICS_LT: FaqTopic[] = [
    {
        id: "orders-delivery",
        title: "Užsakymai ir pristatymas",
        items: [
            {
                question: "Per kiek laiko įvykdomas užsakymas?",
                answer: "Užsakymai paprastai įvykdomi per 1–2 darbo dienas. Išpardavimų ir švenčių metu tai gali užtrukti šiek tiek ilgiau; jei užsakymas vėluos, jus informuosime."
            },
            {
                question: "Kiek laiko trunka pristatymas?",
                answer: "Standartinis pristatymas daugumai užsakymų šalies viduje trunka 5–7 darbo dienas, skubus – 2–3 darbo dienas. Tarptautinio pristatymo terminai priklauso nuo paskirties šalies."
            },
            {
                question: "Ar galiu pakeisti pristatymo adresą po užsakymo?",
                answer: "Taip, jei užsakymas dar neišsiųstas. Kuo greičiau susisiekite su mumis nurodydami užsakymo numerį ir mes patikrinsime jo būseną."
            },
            {
                question: "Ar siunčiate į užsienį?",
                answer: "Taip, į pasirinktas šalis. Pristatymo terminai priklauso nuo šalies ir vežėjo, o sekimo informaciją gausite vos tik siunta bus išsiųsta."
            },
            {
                question: "Kaip sekti savo užsakymą?",
                answer: "Kai užsakymas išsiunčiamas, el. paštu atsiunčiame sekimo nuorodą."
            }
        ]
    },
    {
        id: "payment",
        title: "Mokėjimas",
        items: [
            {
                question: "Kokius mokėjimo būdus priimate?",
                answer: "Visa, Mastercard, American Express, PayPal, Apple Pay ir Google Pay."
            },
            {
                question: "Ar mano mokėjimas saugus?",
                answer: "Mokėjimus apdoroja patikimi mokėjimo paslaugų teikėjai, taikantys pramonės standartus atitinkančias saugumo priemones. Mes niekada nesaugome visų jūsų kortelės duomenų."
            }
        ]
    },
    {
        id: "returns-exchanges",
        title: "Grąžinimas ir pinigų grąžinimas",
        items: [
            {
                question: "Kokios jūsų grąžinimo taisyklės?",
                answer: "Tinkamas prekes galite grąžinti per 30 dienų nuo pristatymo ir atgauti pinigus į pradinį mokėjimo būdą. Prekės turi būti nenaudotos ir grąžinamos originalioje pakuotėje su etiketėmis ir priedais. Galutinio išpardavimo, personalizuotų ir greitai gendančių prekių grąžinti negalima."
            },
            {
                question: "Ką daryti, jei prekė atkeliavo sugadinta?",
                answer: "Per 48 valandas nuo pristatymo susisiekite su mumis nurodydami užsakymo numerį ir pridėkite kelias problemos nuotraukas. Pasirūpinsime pakeitimu, grąžinimu arba pinigų grąžinimu."
            },
            {
                question: "Ar galiu prekę pakeisti kita?",
                answer: "Tiesiogiai prekių nekeičiame. Grąžinkite prekę ir atgaukite pinigus, o norimą prekę užsisakykite naujai – taip ją gausite nelaukdami, kol bus sutvarkytas grąžinimas."
            }
        ]
    },
    {
        id: "support",
        title: "Pagalba",
        items: [
            {
                question: "Kaip su jumis susisiekti?",
                answer: "Naudokitės kontaktų puslapyje esančia forma, el. paštu arba telefonu. Atsakome darbo dienomis, paprastai per vieną darbo dieną."
            }
        ]
    }
]

export const FAQ_TOPICS: Record<ShopLocale, FaqTopic[]> = { en: FAQ_TOPICS_EN, lt: FAQ_TOPICS_LT }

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
