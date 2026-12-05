import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import type { HomeBannerFields } from "../../lib/home-content";
import { HOME_CONTENT_MODULE } from "../../modules/home-content";
import HomeContentModuleService from "../../modules/home-content/service";

export type CreateHomeBannerStepInput = HomeBannerFields;

export const createHomeBannerStep = createStep(
  "create-home-banner",
  async (input: CreateHomeBannerStepInput, { container }) => {
    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    const homeBanner = await homeContentModuleService.createHomeBanners(input);

    return new StepResponse(homeBanner, homeBanner.id);
  },
  async (homeBannerId, { container }) => {
    if (!homeBannerId) {
      return;
    }

    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    await homeContentModuleService.deleteHomeBanners(homeBannerId);
  }
);
