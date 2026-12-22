import { PRODUCT_REVIEW_MODULE } from "../../../../../../modules/product-review"
import { GET } from "../route"

describe("GET /store/products/:id/reviews", () => {
  it("asks only for approved reviews and their public fields", async () => {
    const listAndCountReviews = jest.fn(async (_filters: unknown, _config: { select: string[] }) => [[], 0])
    const services: Record<string, unknown> = {
      [PRODUCT_REVIEW_MODULE]: { listAndCountReviews, getAverageRating: async () => 0 },
    }
    const req = { params: { id: "prod_1" }, validatedQuery: { limit: 10, offset: 0 }, scope: { resolve: (key: string) => services[key] } }

    await GET(req as never, { json: jest.fn() } as never)

    const [filters, config] = listAndCountReviews.mock.calls[0]!
    expect(filters).toEqual({ product_id: "prod_1", status: "approved" })
    expect(config.select).toContain("content")
    expect(config.select).not.toContain("customer_id")
    expect(config.select).not.toContain("status")
  })
})
