import { MedusaRequest, MedusaResponse, MedusaNextFunction } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createHash } from "crypto"

// The IP comes from Express's configured trusted-proxy policy, never directly from a header.
export async function restockRateLimit(req: MedusaRequest, res: MedusaResponse, next: MedusaNextFunction) {
  const db = req.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION)
  const key = createHash("sha256").update(req.ip || req.socket.remoteAddress || "unknown").digest("hex")
  const result = await db.raw(`insert into restock_rate_limit (key, window_start, count) values (?, now(), 1)
    on conflict (key) do update set window_start = case when restock_rate_limit.window_start < now() - interval '1 hour' then now() else restock_rate_limit.window_start end,
    count = case when restock_rate_limit.window_start < now() - interval '1 hour' then 1 else restock_rate_limit.count + 1 end returning count`, [key])
  if (result.rows[0].count > 30) return res.status(429).json({ message: "Too many requests. Please try again later." })
  return next()
}
