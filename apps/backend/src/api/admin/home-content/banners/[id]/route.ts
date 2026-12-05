import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { deleteHomeBannerWorkflow } from "../../../../../workflows/delete-home-banner";
import { updateHomeBannerWorkflow } from "../../../../../workflows/update-home-banner";
import type { PostAdminUpdateHomeBannerBody } from "../../validators";

export async function POST(req: MedusaRequest<PostAdminUpdateHomeBannerBody>, res: MedusaResponse) {
  const { result } = await updateHomeBannerWorkflow(req.scope).run({
    input: {
      id: req.params.id,
      ...req.validatedBody,
    },
  });

  res.status(200).json(result);
}

export async function DELETE(req: MedusaRequest, res: MedusaResponse) {
  const { result } = await deleteHomeBannerWorkflow(req.scope).run({
    input: {
      id: req.params.id,
    },
  });

  res.status(200).json(result);
}
