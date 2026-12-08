import { MedusaRequest, MedusaResponse } from "@medusajs/framework"
import { deleteReviewWorkflow } from "../../../../workflows/delete-review"

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { id } = req.params

  await deleteReviewWorkflow(req.scope).run({ input: { id } })

  res.json({
    id,
    object: "review",
    deleted: true,
  })
}
