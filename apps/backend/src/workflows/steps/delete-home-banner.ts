import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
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

    const fileIds = [original.image_file_id, original.mobile_image_file_id].filter((fileId): fileId is string => Boolean(fileId));

    return new StepResponse({ id: input.id, deleted: true, fileIds }, original);
  },
  async (original, { container }) => {
    if (!original) {
      return;
    }

    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    await homeContentModuleService.createHomeBanners({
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
