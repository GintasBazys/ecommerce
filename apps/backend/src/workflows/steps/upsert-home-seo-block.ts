import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import { HOME_CONTENT_MODULE } from "../../modules/home-content";
import HomeContentModuleService from "../../modules/home-content/service";

export type UpsertHomeSeoBlockStepInput = {
  locale: string;
  heading: string;
  content_html: string;
  is_active?: boolean;
};

type UpsertCompensation =
  | { created: true; id: string }
  | { created: false; original: { id: string; heading: string; content_html: string; is_active: boolean } };

export const upsertHomeSeoBlockStep = createStep(
  "upsert-home-seo-block",
  async (input: UpsertHomeSeoBlockStepInput, { container }) => {
    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);
    const [existing] = await homeContentModuleService.listHomeSeoBlocks({ locale: input.locale }, { take: 1 });

    if (!existing) {
      const created = await homeContentModuleService.createHomeSeoBlocks(input);
      return new StepResponse(created, { created: true, id: created.id } as UpsertCompensation);
    }

    const updated = await homeContentModuleService.updateHomeSeoBlocks({ id: existing.id, ...input });
    return new StepResponse(updated, {
      created: false,
      original: { id: existing.id, heading: existing.heading, content_html: existing.content_html, is_active: existing.is_active },
    } as UpsertCompensation);
  },
  async (compensation, { container }) => {
    if (!compensation) {
      return;
    }

    const homeContentModuleService: HomeContentModuleService = container.resolve(HOME_CONTENT_MODULE);

    if (compensation.created) {
      await homeContentModuleService.deleteHomeSeoBlocks(compensation.id);
      return;
    }

    await homeContentModuleService.updateHomeSeoBlocks(compensation.original);
  }
);
