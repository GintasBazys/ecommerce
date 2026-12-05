import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { HOME_CONTENT_MODULE } from "../../../../modules/home-content";
import HomeContentModuleService from "../../../../modules/home-content/service";
import { createHomeBannerWorkflow } from "../../../../workflows/create-home-banner";
import type { PostAdminCreateHomeBannerBody } from "../validators";

export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const homeContentModuleService: HomeContentModuleService = req.scope.resolve(HOME_CONTENT_MODULE);

  const home_banners = await homeContentModuleService.listHomeBanners(
    {},
    {
      order: {
        placement: "ASC",
        sort_order: "ASC",
        created_at: "ASC",
      },
    }
  );

  res.status(200).json({ home_banners });
}

export async function POST(req: MedusaRequest<PostAdminCreateHomeBannerBody>, res: MedusaResponse) {
  const { result } = await createHomeBannerWorkflow(req.scope).run({
    input: req.validatedBody,
  });

  res.status(200).json(result);
}
