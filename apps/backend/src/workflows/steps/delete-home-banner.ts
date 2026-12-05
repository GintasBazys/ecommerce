import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { getHomeBannerFileIds, toHomeBannerFields } from "../../lib/home-content";
import { HOME_CONTENT_MODULE } from "../../modules/home-content";
import HomeContentModuleService from "../../modules/home-content/service";

export type DeleteHomeBannerStepInput = {
  id: string;
};

export const deleteHomeBannerStep = createStep(
  "delete-home-banner",
  async (input: DeleteHomeBannerStepInput, { container }) => {
    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    const original = await homeContentModuleService.retrieveHomeBanner(input.id);
    await homeContentModuleService.deleteHomeBanners(input.id);

    return new StepResponse({ id: input.id, deleted: true, fileIds: getHomeBannerFileIds(original) }, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    await homeContentModuleService.createHomeBanners({ id: original.id, ...toHomeBannerFields(original) });
  }
);
