import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { HOME_CONTENT_MODULE } from "../../modules/home-content";
import HomeContentModuleService from "../../modules/home-content/service";
import type { HomeBannerPlacement } from "../../lib/home-content";

export type HomeBannerFields = {
  placement: HomeBannerPlacement;
  locale?: string | null;
  title: string;
  subtitle?: string | null;
  alt_text: string;
  link_url: string;
  image_url: string;
  image_file_id: string;
  mobile_image_url?: string | null;
  mobile_image_file_id?: string | null;
  is_active?: boolean;
  starts_at?: Date | null;
  ends_at?: Date | null;
  sort_order?: number;
};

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
