import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { sanitizeHomeSeoHtml } from "../../lib/home-content";
import { HOME_CONTENT_MODULE } from "../../modules/home-content";
import HomeContentModuleService from "../../modules/home-content/service";

export type UpsertHomeSeoBlockStepInput = {
  locale: string;
  heading: string;
  content_html: string;
  is_active?: boolean;
};

export const upsertHomeSeoBlockStep = createStep(
  "upsert-home-seo-block",
  async (input: UpsertHomeSeoBlockStepInput, { container }) => {
    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    const data = { ...input, content_html: sanitizeHomeSeoHtml(input.content_html) };
    const [existing] = await homeContentModuleService.listHomeSeoBlocks({ locale: input.locale }, { take: 1 });

    const homeSeoBlock = existing
      ? await homeContentModuleService.updateHomeSeoBlocks({ id: existing.id, ...data })
      : await homeContentModuleService.createHomeSeoBlocks(data);

    // Compensation restores the previous text, or removes the block when this step created it.
    const original = existing
      ? { heading: existing.heading, content_html: existing.content_html, is_active: existing.is_active }
      : null;

    return new StepResponse(homeSeoBlock, { id: homeSeoBlock.id, original });
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return;
    }

    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);

    if (compensation.original) {
      await homeContentModuleService.updateHomeSeoBlocks({ id: compensation.id, ...compensation.original });
      return;
    }

    await homeContentModuleService.deleteHomeSeoBlocks(compensation.id);
  }
);
