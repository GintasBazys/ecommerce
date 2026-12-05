import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { HomeBannerRecord, HomeSeoBlockRecord, normalizeHomeContentLocale, selectHomeContent } from "../../../lib/home-content";
import { HOME_CONTENT_MODULE } from "../../../modules/home-content";
import HomeContentModuleService from "../../../modules/home-content/service";

// Public homepage banners and SEO text for one locale (`?locale=lt`, else the request locale).
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const homeContentModuleService: HomeContentModuleService = req.scope.resolve(HOME_CONTENT_MODULE);
  const locale = normalizeHomeContentLocale(req.query.locale ?? req.locale);

  const [banners, seoBlocks] = await Promise.all([
    homeContentModuleService.listHomeBanners({ is_active: true }),
    homeContentModuleService.listHomeSeoBlocks({ is_active: true }),
  ]);

  res.status(200).json(selectHomeContent(banners as HomeBannerRecord[], seoBlocks as HomeSeoBlockRecord[], locale));
}
