import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { HOME_CONTENT_MODULE } from "../../../../modules/home-content";
import HomeContentModuleService from "../../../../modules/home-content/service";
import { upsertHomeSeoBlockWorkflow } from "../../../../workflows/upsert-home-seo-block";
import type { PostAdminUpsertHomeSeoBlockBody } from "../validators";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const homeContentModuleService: HomeContentModuleService = req.scope.resolve(HOME_CONTENT_MODULE);
  const home_seo_blocks = await homeContentModuleService.listHomeSeoBlocks({}, { order: { locale: "ASC" } });

  res.status(200).json({ home_seo_blocks });
}

export async function POST(req: MedusaRequest<PostAdminUpsertHomeSeoBlockBody>, res: MedusaResponse) {
  const { result } = await upsertHomeSeoBlockWorkflow(req.scope).run({
    input: req.validatedBody,
  });

  res.status(200).json(result);
}
