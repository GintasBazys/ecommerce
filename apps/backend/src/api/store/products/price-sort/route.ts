import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, QueryContext } from "@medusajs/framework/utils"

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const {
    region_id,
    category_id,
    q,
    dir,
    order,
    limit = 9,
    offset = 0,
  } = req.query as any

  if (!region_id) {
    return res.status(400).json({ message: "region_id is required" })
  }

  const isDesc = typeof order === "string" ? order.startsWith("-") : String(dir || "asc") === "desc"

  const take = Number(offset) + Number(limit)

  let productIds: string[] | undefined

  if (category_id) {
    const { data: categories } = await query.graph({
      entity: "product_category",
      fields: ["products.id"],
      filters: { id: category_id },
    })

    productIds = Array.from(
      new Set(
        (categories[0]?.products ?? [])
          .map((product: any) => product?.id)
          .filter((id: unknown): id is string => typeof id === "string")
      )
    )

    if (!productIds.length) {
      return res.json({
        products: [],
        count: 0,
      })
    }
  }

  const ctx =
    region_id ? { variants: { calculated_price: QueryContext({ region_id }) } } : undefined

  const { data: products } = await query.graph({
    entity: "product",
    fields: [
      "id",
      "title",
      "handle",
      "created_at",
      "variants.id",
      "variants.calculated_price.calculated_amount",
      "*",
    ],
    filters: {
      ...(productIds ? { id: productIds } : {}),
      ...(q ? { q } : {}),
    },
    context: ctx,
    pagination: { skip: 0, take },
  })

  const missingSentinel = isDesc ? Number.NEGATIVE_INFINITY : Number.POSITIVE_INFINITY

  const withMin = products.map((p: any) => {
    const nums = (p.variants ?? [])
      .map((v: any) => v?.calculated_price?.calculated_amount)
      .filter((n: any) => typeof n === "number") as number[]
    const _min = nums.length ? Math.min(...nums) : missingSentinel
    return { ...p, _min }
  })

  withMin.sort((a: any, b: any) => {
    if (a._min !== b._min) return isDesc ? b._min - a._min : a._min - b._min
    const ca = String(a.created_at ?? "")
    const cb = String(b.created_at ?? "")
    if (ca !== cb) return ca.localeCompare(cb)
    return String(a.id).localeCompare(String(b.id))
  })

  const start = Number(offset)
  const end = start + Number(limit)


  return res.json({
    products: withMin.slice(start, end),
    count: withMin.length,
  })
}
