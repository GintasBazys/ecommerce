import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { HOME_CONTENT_MODULE } from "../../modules/home-content";
import HomeContentModuleService from "../../modules/home-content/service";
import type { HomeBannerFields } from "./create-home-banner";

export type UpdateHomeBannerStepInput = Partial<HomeBannerFields> & { id: string };

export const updateHomeBannerStep = createStep(
  "update-home-banner",
  async (input: UpdateHomeBannerStepInput, { container }) => {
    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    const original = await homeContentModuleService.retrieveHomeBanner(input.id);
    const homeBanner = await homeContentModuleService.updateHomeBanners(input);

    // File ids that the update replaced; the workflow removes them from storage.
    const replacedFileIds = [original.image_file_id, original.mobile_image_file_id].filter(
      (fileId): fileId is string => Boolean(fileId) && fileId !== homeBanner.image_file_id && fileId !== homeBanner.mobile_image_file_id
    );

    return new StepResponse({ homeBanner, replacedFileIds }, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    await homeContentModuleService.updateHomeBanners({
      id: original.id,
      placement: original.placement,
      locale: original.locale,
      title: original.title,
      subtitle: original.subtitle,
      alt_text: original.alt_text,
      link_url: original.link_url,
      image_url: original.image_url,
      image_file_id: original.image_file_id,
      mobile_image_url: original.mobile_image_url,
      mobile_image_file_id: original.mobile_image_file_id,
      is_active: original.is_active,
      starts_at: original.starts_at,
      ends_at: original.ends_at,
      sort_order: original.sort_order,
    });
  }
);
