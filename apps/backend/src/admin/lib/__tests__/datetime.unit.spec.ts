/// <reference types="jest" />
import { toDateTimeLocalValue, toIsoDateTime } from "../datetime"

describe("admin datetime helpers", () => {
  it("round-trips a stored date through the datetime-local input unchanged", () => {
    const stored = "2026-12-10T08:30:00.000Z"

    expect(toIsoDateTime(toDateTimeLocalValue(stored))).toBe(stored)
  })

  it("maps empty and invalid values to an empty input and null payload", () => {
    expect(toDateTimeLocalValue(null)).toBe("")
    expect(toDateTimeLocalValue("not a date")).toBe("")
    expect(toIsoDateTime("")).toBeNull()
  })
})
