import { describe, expect, it } from "vitest"

import { createFaqSchema, FAQ_TOPICS, type FaqTopic } from "~/utils/faq"

describe("createFaqSchema", () => {
    it("lists every question of every topic with its answer, in page order", () => {
        const topics: FaqTopic[] = [
            { id: "a", title: "A", items: [{ question: "Q1?", answer: "A1." }] },
            {
                id: "b",
                title: "B",
                items: [
                    { question: "Q2?", answer: "A2." },
                    { question: "Q3?", answer: "A3." }
                ]
            }
        ]

        expect(createFaqSchema(topics, "https://shop.test/faq")).toEqual({
            "@type": "FAQPage",
            "@id": "https://shop.test/faq#faq",
            mainEntity: [
                { "@type": "Question", name: "Q1?", acceptedAnswer: { "@type": "Answer", text: "A1." } },
                { "@type": "Question", name: "Q2?", acceptedAnswer: { "@type": "Answer", text: "A2." } },
                { "@type": "Question", name: "Q3?", acceptedAnswer: { "@type": "Answer", text: "A3." } }
            ]
        })
    })

    it("gives every FAQ topic a unique anchor id", () => {
        const ids = FAQ_TOPICS.en.map((topic) => topic.id)
        expect(new Set(ids).size).toBe(ids.length)
    })

    it("has the same topics, with the same number of questions, in every language", () => {
        const shape = (topics: FaqTopic[]) => topics.map((topic) => [topic.id, topic.items.length])
        expect(shape(FAQ_TOPICS.lt)).toEqual(shape(FAQ_TOPICS.en))
    })
})
