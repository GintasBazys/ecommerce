import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { HomeBannerFields, getHomeBannerFileIds, toHomeBannerFields } from "../../lib/home-content";
import { HOME_CONTENT_MODULE } from "../../modules/home-content";
import HomeContentModuleService from "../../modules/home-content/service";

export type UpdateHomeBannerStepInput = Partial<HomeBannerFields> & { id: string };

export const updateHomeBannerStep = createStep(
  "update-home-banner",
  async (input: UpdateHomeBannerStepInput, { container }) => {
    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    const original = await homeContentModuleService.retrieveHomeBanner(input.id);
    const homeBanner = await homeContentModuleService.updateHomeBanners(input);

    // File ids that the update replaced; the workflow removes them from storage.
    const currentFileIds = getHomeBannerFileIds(homeBanner);
    const replacedFileIds = getHomeBannerFileIds(original).filter((fileId) => !currentFileIds.includes(fileId));

    return new StepResponse({ homeBanner, replacedFileIds }, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    await homeContentModuleService.updateHomeBanners({ id: original.id, ...toHomeBannerFields(original) });
  }
);
