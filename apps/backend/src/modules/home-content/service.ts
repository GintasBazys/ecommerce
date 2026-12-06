import { MedusaService } from "@medusajs/framework/utils";
import HomeBanner from "./models/home-banner";
import HomeSeoBlock from "./models/home-seo-block";

class HomeContentModuleService extends MedusaService({
  HomeBanner,
  HomeSeoBlock,
}) {
  // The homepage has a single SEO block: the oldest row, or null before one is saved.
  async getHomeSeoBlock() {
    const [homeSeoBlock] = await this.listHomeSeoBlocks({}, { take: 1, order: { created_at: "ASC" } });

    return homeSeoBlock ?? null;
  }
}

export default HomeContentModuleService;
