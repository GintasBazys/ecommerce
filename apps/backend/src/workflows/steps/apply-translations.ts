import { applyTranslations } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"

type QueriedRecord = Record<string, unknown>

export type ApplyTranslationsStepInput = {
  // Queried records; every nested record with an id gets its translated fields.
  records: QueriedRecord[]
  // A Medusa locale code ("lt-LT"); records are returned as they are without one.
  locale: string | null | undefined
}

// Puts the Translation Module's text for `locale` into queried records, such as a return's reasons for an
// email in the customer's language. Records are read-only data, so there is nothing to compensate.
export const applyTranslationsStep = createStep("apply-translations", async ({ records, locale }: ApplyTranslationsStepInput, { container }) => {
  const translated = structuredClone(records)
  if (locale && translated.length) {
    await applyTranslations({ localeCode: locale, objects: translated, container })
  }
  return new StepResponse(translated)
})
