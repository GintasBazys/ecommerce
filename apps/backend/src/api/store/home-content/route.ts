import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { applyTranslations } from "@medusajs/framework/utils";
import { selectHomeContent } from "../../../lib/home-content";
import { HOME_CONTENT_MODULE } from "../../../modules/home-content";
import HomeContentModuleService from "../../../modules/home-content/service";

// Public homepage banners and SEO text, in the request's locale where translated.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const homeContentModuleService: HomeContentModuleService = req.scope.resolve(HOME_CONTENT_MODULE);

  const [banners, seoBlock] = await Promise.all([
    // Creation order breaks sort_order ties, so equally ranked banners keep a stable order.
    homeContentModuleService.listHomeBanners({ is_active: true }, { order: { sort_order: "ASC", created_at: "ASC" } }),
    homeContentModuleService.getHomeSeoBlock(),
  ]);

  await applyTranslations({ localeCode: req.locale, objects: [...banners, seoBlock], container: req.scope });

  res.status(200).json(selectHomeContent(banners, seoBlock));
}
