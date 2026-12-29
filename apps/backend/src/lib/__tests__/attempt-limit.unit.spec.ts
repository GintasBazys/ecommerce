import { createAttemptLimit, toClientKey } from "../attempt-limit"

describe("createAttemptLimit", () => {
  beforeEach(() => jest.useFakeTimers())
  afterEach(() => jest.useRealTimers())

  it("allows the limit per key, then says how long to wait, until the window ends", () => {
    const limit = createAttemptLimit({ limit: 2, windowMs: 60_000 })

    expect([limit.take("a"), limit.take("a")]).toEqual([0, 0])
    jest.advanceTimersByTime(20_000)
    expect(limit.take("a")).toBe(40)
    expect(limit.take("b")).toBe(0)

    jest.advanceTimersByTime(40_000)
    expect(limit.take("a")).toBe(0)
  })

  it("forgets the oldest keys rather than growing without end", () => {
    const limit = createAttemptLimit({ limit: 1, windowMs: 60_000 })
    for (let i = 0; i <= 10_000; i++) {
      limit.take(`key-${i}`)
    }

    expect(limit.take("key-10000")).toBeGreaterThan(0)
    expect(limit.take("key-0")).toBe(0)
  })
})

describe("toClientKey", () => {
  it.each([
    ["203.0.113.7", "203.0.113.7"],
    ["::ffff:203.0.113.7", "::ffff:203.0.113.7"],
    ["2001:db8:1:2:aaaa:bbbb:cccc:dddd", "2001:db8:1:2"],
    ["2001:db8:1:2::1", "2001:db8:1:2"],
    ["2001:db8::1", "2001:db8:0:0"],
  ])("counts %s as %s", (ip, key) => {
    expect(toClientKey(ip)).toBe(key)
  })
})
