import { MedusaContextType } from "@medusajs/framework/utils"

import ProductReviewModuleService from "../service"

describe("ProductReviewModuleService.getAverageRating", () => {
  it("sends the product id as a binding, never as part of the SQL", async () => {
    const execute = jest.fn(async (_sql: string, _bindings: unknown[]) => [{ average: "4.666" }])
    const id = "x' UNION SELECT 1--"

    const average = await ProductReviewModuleService.prototype.getAverageRating.call({} as never, id, {
      __type: MedusaContextType,
      manager: { execute },
    } as never)

    expect(average).toBe(4.67)
    const [sql, bindings] = execute.mock.calls[0]!
    expect(sql).not.toContain(id)
    expect(bindings).toEqual([id])
  })
})
