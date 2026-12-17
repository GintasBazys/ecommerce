import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import type { LocalizedHandleEntityType } from "../../lib/localized-handles";
import { LOCALIZED_HANDLE_MODULE } from "../../modules/localized-handle";
import type LocalizedHandleModuleService from "../../modules/localized-handle/service";

export type DeleteLocalizedHandlesStepInput = {
  entity_ids: string[];
};

type DeletedHandle = { entity_type: LocalizedHandleEntityType; entity_id: string; locale_code: string; handle: string };

// Removes deleted records' localized handles, so the handles can be given to other records.
export const deleteLocalizedHandlesStep = createStep(
  "delete-localized-handles",
  async (input: DeleteLocalizedHandlesStepInput, { container }) => {
    if (!input.entity_ids.length) {
      return new StepResponse([] as DeletedHandle[], [] as DeletedHandle[]);
    }

    const service: LocalizedHandleModuleService = container.resolve(LOCALIZED_HANDLE_MODULE);
    const rows = await service.listLocalizedHandles({ entity_id: input.entity_ids });

    if (rows.length) {
      await service.deleteLocalizedHandles(rows.map((row) => row.id));
    }

    const deleted: DeletedHandle[] = rows.map(({ entity_type, entity_id, locale_code, handle }) => ({
      entity_type,
      entity_id,
      locale_code,
      handle,
    }));

    return new StepResponse(deleted, deleted);
  },
  async (deleted, { container }) => {
    if (!deleted?.length) {
      return;
    }

    const service: LocalizedHandleModuleService = container.resolve(LOCALIZED_HANDLE_MODULE);
    await service.createLocalizedHandles(deleted);
  }
);
