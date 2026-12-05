import { MedusaService } from "@medusajs/framework/utils";
import HomeBanner from "./models/home-banner";
import HomeSeoBlock from "./models/home-seo-block";

class HomeContentModuleService extends MedusaService({
  HomeBanner,
  HomeSeoBlock,
}) {}

export default HomeContentModuleService;
