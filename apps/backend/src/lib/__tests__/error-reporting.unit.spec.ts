import type { ErrorEvent } from "@sentry/node"
import type { Logger } from "@medusajs/framework/types"
import { serializeError } from "@medusajs/framework/utils"

import { reportLoggedErrors, scrubEvent, scrubMessage } from "../error-reporting"

describe("scrubMessage", () => {
  it.each([
    [
      `insert into "order_address" ("first_name", "address_1") values ('Jonas', 'Gedimino pr. 1 - 2') - duplicate key value violates unique constraint "x"`,
      `[query] - duplicate key value violates unique constraint "x"`,
    ],
    [
      `Could not send the welcome email: select "c0".* from "customer" as "c0"\nwhere "c0"."email" = 'jonas@example.com' - Connection terminated`,
      "Could not send the welcome email: [query] - Connection terminated",
    ],
    ["Invalid recipient: Jonas <jonas.jonaitis+shop@example.co.uk>", "Invalid recipient: Jonas <[email]>"],
    ["Key (email)=(jonas@example.com) already exists.", "Key (email)=([values]) already exists."],
    [
      `insert into "customer" ("first_name") values ('Jonas') - new row violates check constraint "x"\n - detail: Failing row contains (cus_1, Jonas, Jonaitis (Jr), +37060000000).`,
      "[query] - detail: Failing row contains ([values]).",
    ],
    [
      `update "public"."customer" as "c0" set "phone" = '+37060000000' where "c0"."id" = 'cus_1' - deadlock detected`,
      "[query] - deadlock detected",
    ],
    [`with "found" as (select * from "customer" where "phone" = '+37060000000') select 1 - syntax error`, "[query] - syntax error"],
    ["Could not update order_01ABC with its totals - timeout", "Could not update order_01ABC with its totals - timeout"],
  ])("cleans %j", (message, expected) => {
    expect(scrubMessage(message)).toBe(expected)
  })
})

describe("scrubEvent", () => {
  it("cleans the message, every exception in the cause chain and the log line", () => {
    const event = {
      type: undefined,
      message: "Failed for a@example.com",
      exception: { values: [{ type: "Error", value: "b@example.com" }, { type: "Error", value: "c@example.com" }] },
      extra: { log: "Failed for d@example.com" },
    } satisfies ErrorEvent

    expect(JSON.stringify(scrubEvent(event))).not.toContain("@example.com")
  })

  it("drops the copy of the error object that Sentry adds for errors that are not Error instances", () => {
    const event = {
      type: undefined,
      extra: { __serialized__: { detail: "Failing row contains (Jonas)" }, log: "Could not create the customer" },
    } satisfies ErrorEvent

    expect(scrubEvent(event).extra).toEqual({ log: "Could not create the customer" })
  })
})

describe("reportLoggedErrors", () => {
  const setUp = () => {
    const original = { error: jest.fn(), warn: jest.fn() }
    const logger = { ...original } as unknown as Logger
    const sentry = { captureException: jest.fn(), captureMessage: jest.fn() }
    reportLoggedErrors(logger, sentry)
    return { logger, original, sentry }
  }

  it("reports logged errors and still logs them", () => {
    const { logger, original, sentry } = setUp()
    const error = new Error("boom")

    logger.error(error)
    logger.error("Could not send the email", error)
    logger.error("Scheduled job failed")

    expect(original.error).toHaveBeenCalledTimes(3)
    expect(original.error).toHaveBeenCalledWith("Could not send the email", error)
    expect(sentry.captureException).toHaveBeenNthCalledWith(1, error)
    expect(sentry.captureException).toHaveBeenNthCalledWith(2, error, { extra: { log: "Could not send the email" } })
    expect(sentry.captureMessage).toHaveBeenCalledWith("Scheduled job failed", "error")
  })

  it("reports a failed subscriber, which Medusa logs as a warning, but no other warning", () => {
    const { logger, original, sentry } = setUp()
    const error = new Error("subscriber failed")

    logger.warn("An error occurred while processing order.placed:")
    logger.warn(error as unknown as string)

    expect(original.warn).toHaveBeenCalledTimes(2)
    expect(sentry.captureException).toHaveBeenCalledTimes(1)
    expect(sentry.captureException).toHaveBeenCalledWith(error)
    expect(sentry.captureMessage).not.toHaveBeenCalled()
  })

  it("reports the plain copy of an error that a failed workflow throws as an error with the original stack", () => {
    const { logger, sentry } = setUp()
    const original = Object.assign(new TypeError("step failed"), { cause: serializeError(new Error("connection refused")) })
    const copy = serializeError(original) as Error
    expect(copy).not.toBeInstanceOf(Error)

    logger.warn(copy as unknown as string)
    logger.error(copy)
    logger.error("Could not send the email", copy)

    expect(sentry.captureException).toHaveBeenCalledTimes(3)
    for (const [reported] of sentry.captureException.mock.calls) {
      expect(reported).toBeInstanceOf(Error)
      expect(reported).toMatchObject({ name: "TypeError", message: "step failed", stack: original.stack })
      expect(reported.cause).toBeInstanceOf(Error)
      expect(reported.cause).toMatchObject({ message: "connection refused" })
    }
  })
})
