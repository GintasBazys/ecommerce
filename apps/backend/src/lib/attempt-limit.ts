const MAX_KEYS = 10_000

type Attempts = { count: number; resetAt: number }

/**
 * Counts attempts per key in fixed windows. `take` counts one and answers 0 while the key is within its limit, or else
 * the seconds until it may try again.
 *
 * Counts are kept in this process's memory: the shop runs one Medusa process, and a restart only starts them over.
 */
export function createAttemptLimit({ limit, windowMs }: { limit: number; windowMs: number }) {
  const attempts = new Map<string, Attempts>()

  // Someone trying ever new keys must not fill the memory.
  const makeRoom = (now: number) => {
    for (const [key, { resetAt }] of attempts) {
      if (resetAt <= now) {
        attempts.delete(key)
      }
    }
    for (const key of attempts.keys()) {
      if (attempts.size < MAX_KEYS) {
        break
      }
      attempts.delete(key)
    }
  }

  return {
    take(key: string): number {
      const now = Date.now()
      const current = attempts.get(key)

      if (!current || current.resetAt <= now) {
        if (attempts.size >= MAX_KEYS) {
          makeRoom(now)
        }
        attempts.set(key, { count: 1, resetAt: now + windowMs })
        return 0
      }

      current.count += 1
      return current.count <= limit ? 0 : Math.ceil((current.resetAt - now) / 1000)
    },
  }
}

/** An address to count by. One IPv6 customer usually has a whole /64 network, so its addresses count as one. */
export function toClientKey(ip: string): string {
  // "::ffff:203.0.113.7" is an IPv4 address.
  if (!ip.includes(":") || ip.includes(".")) {
    return ip
  }

  return [...(ip.split("::")[0] ?? "").split(":"), "0", "0", "0", "0"].slice(0, 4).join(":")
}
