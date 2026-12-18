/// <reference types="jest" />
import { emailText } from "../email-text"

// Each language's text has the same shape as English: the same keys, strings where English has strings and
// functions taking the same arguments where English has functions. TypeScript checks the keys; this also
// catches a function given fewer parameters than the template passes.
function shape(value: unknown): unknown {
  if (typeof value === "function") {
    return `function/${value.length}`
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, shape(child)]))
  }
  return typeof value
}

describe("email text", () => {
  it("has the same shape in Lithuanian as in English", () => {
    expect(shape(emailText("lt"))).toEqual(shape(emailText("en")))
  })

  // Lithuanian counts are written as "(n)" after the noun ("Likusios prekės (3)"), which reads correctly for every
  // number without the three plural forms the storefront uses (i18n/plurals.ts).
  it("writes Lithuanian counts in the form that needs no plural", () => {
    const text = emailText("lt")
    for (const count of [1, 2, 10, 21]) {
      expect(text.orderFulfilled.remaining(count)).toContain(`(${count})`)
      expect(text.orderShipped.remaining(count)).toContain(`(${count})`)
      expect(text.giftCard.subjectMany(count, "Shop")).toContain(`(${count})`)
    }
  })
})
