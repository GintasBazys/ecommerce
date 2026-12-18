import { ContainerRegistrationKeys, MedusaError, normalizeLocale } from "@medusajs/framework/utils";
import { StepResponse, createStep } from "@medusajs/framework/workflows-sdk";
import {
  HANDLE_PATTERN,
  HANDLE_SOURCES,
  type LocalizedHandleEntityType,
} from "../../lib/localized-handles";
import { LOCALIZED_HANDLE_MODULE } from "../../modules/localized-handle";
import type LocalizedHandleModuleService from "../../modules/localized-handle/service";
import { DEFAULT_SHOP_LANGUAGE } from "../../lib/locales";

export type SetLocalizedHandlesStepInput = {
  entity_type: LocalizedHandleEntityType;
  entity_id: string;
  // Locale code to handle; an empty handle removes the record's handle in that locale.
  handles: Record<string, string>;
};

type StoredHandle = { locale_code: string; handle: string };

type Compensation = {
  entity_type: LocalizedHandleEntityType;
  entity_id: string;
  locales: string[];
  previous: StoredHandle[];
};

// Sets a record's handles in other locales. A handle must name only this record among its type, both
// among other localized handles in that locale and among the records' own handles, so a URL always
// resolves to one record.
export const setLocalizedHandlesStep = createStep(
  "set-localized-handles",
  async (input: SetLocalizedHandlesStepInput, { container }) => {
    const service: LocalizedHandleModuleService = container.resolve(LOCALIZED_HANDLE_MODULE);
    const query = container.resolve(ContainerRegistrationKeys.QUERY);
    const source = HANDLE_SOURCES[input.entity_type];

    const wanted = new Map<string, string>();
    for (const [locale, handle] of Object.entries(input.handles)) {
      const localeCode = normalizeLocale(locale);
      const value = handle.trim();

      if (localeCode === DEFAULT_SHOP_LANGUAGE) {
        throw new MedusaError(MedusaError.Types.INVALID_DATA, `${DEFAULT_SHOP_LANGUAGE} uses the record's own handle.`);
      }
      if (value && !HANDLE_PATTERN.test(value)) {
        throw new MedusaError(
          MedusaError.Types.INVALID_DATA,
          `"${value}" is not a valid handle: use lowercase letters, digits and single hyphens.`
        );
      }

      wanted.set(localeCode, value);
    }

    const { data: records } = await query.graph({
      entity: source.entity,
      fields: ["id"],
      filters: { id: input.entity_id },
    });
    if (!records.length) {
      throw new MedusaError(MedusaError.Types.NOT_FOUND, `${input.entity_type} ${input.entity_id} was not found.`);
    }

    const newHandles = [...wanted.values()].filter(Boolean);
    if (newHandles.length) {
      const { data: ownHandleClashes } = await query.graph({
        entity: source.entity,
        fields: ["id", source.field],
        filters: { [source.field]: newHandles, id: { $ne: input.entity_id } },
      });
      if (ownHandleClashes.length) {
        const clash = (ownHandleClashes[0] as Record<string, string>)[source.field];
        throw new MedusaError(MedusaError.Types.DUPLICATE_ERROR, `Another ${input.entity_type} already uses the handle "${clash}".`);
      }

      for (const [localeCode, handle] of wanted) {
        if (!handle) {
          continue;
        }
        const [clash] = await service.listLocalizedHandles(
          { entity_type: input.entity_type, locale_code: localeCode, handle, entity_id: { $ne: input.entity_id } },
          { take: 1 }
        );
        if (clash) {
          throw new MedusaError(
            MedusaError.Types.DUPLICATE_ERROR,
            `Another ${input.entity_type} already uses the handle "${handle}" in ${localeCode}.`
          );
        }
      }
    }

    const locales = [...wanted.keys()];
    const existing = locales.length
      ? await service.listLocalizedHandles({ entity_id: input.entity_id, locale_code: locales })
      : [];
    const existingByLocale = new Map(existing.map((row) => [row.locale_code, row]));

    const toDelete = existing.filter((row) => wanted.get(row.locale_code) !== row.handle).map((row) => row.id);
    const toCreate = [...wanted]
      .filter(([localeCode, handle]) => handle && existingByLocale.get(localeCode)?.handle !== handle)
      .map(([locale_code, handle]) => ({ entity_type: input.entity_type, entity_id: input.entity_id, locale_code, handle }));

    // Old rows go first, so a handle moved between locales never trips the unique indexes.
    if (toDelete.length) {
      await service.deleteLocalizedHandles(toDelete);
    }
    if (toCreate.length) {
      await service.createLocalizedHandles(toCreate);
    }

    const compensation: Compensation = {
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      locales,
      previous: existing.map(({ locale_code, handle }) => ({ locale_code, handle })),
    };

    return new StepResponse(compensation, compensation);
  },
  async (compensation, { container }) => {
    if (!compensation?.locales.length) {
      return;
    }

    const service: LocalizedHandleModuleService = container.resolve(LOCALIZED_HANDLE_MODULE);
    const current = await service.listLocalizedHandles(
      { entity_id: compensation.entity_id, locale_code: compensation.locales },
      { select: ["id"] }
    );

    if (current.length) {
      await service.deleteLocalizedHandles(current.map((row) => row.id));
    }
    if (compensation.previous.length) {
      await service.createLocalizedHandles(
        compensation.previous.map((row) => ({ ...row, entity_type: compensation.entity_type, entity_id: compensation.entity_id }))
      );
    }
  }
);
