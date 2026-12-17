import type { MedusaContainer } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";
import { LOCALIZED_HANDLE_MODULE } from "../modules/localized-handle";
import type LocalizedHandleModuleService from "../modules/localized-handle/service";
import type { LocalizedHandleEntityType } from "./localized-handles";
import { languageOf } from "./locales";

// Helpers the seed scripts share to give seeded records their Lithuanian text and handles. Both only add
// what is missing, so re-running a seed never overwrites translations or handles edited in the admin.

export const SEED_LOCALE = languageOf("lt");

export type SeedTranslation = {
  // The translated record's table, as the Translation Module names it ("product", "blog_post").
  reference: string;
  reference_id: string;
  translations: Record<string, string>;
};

export type SeedLocalizedHandle = {
  entity_type: LocalizedHandleEntityType;
  entity_id: string;
  handle: string;
};

// Adds Lithuanian translations for records that have none yet; returns how many were added.
export async function seedTranslations(container: MedusaContainer, rows: SeedTranslation[]): Promise<number> {
  if (!rows.length) {
    return 0;
  }

  const translationModuleService = container.resolve(Modules.TRANSLATION);
  const existing = await translationModuleService.listTranslations(
    { reference_id: rows.map((row) => row.reference_id), locale_code: SEED_LOCALE },
    { select: ["reference_id"] }
  );
  // Also skips a record listed twice (an option shared by several products).
  const translated = new Set(existing.map((translation) => translation.reference_id));
  const missing = rows.filter((row) => {
    if (translated.has(row.reference_id)) {
      return false;
    }
    translated.add(row.reference_id);
    return true;
  });

  if (missing.length) {
    await translationModuleService.createTranslations(missing.map((row) => ({ ...row, locale_code: SEED_LOCALE })));
  }

  return missing.length;
}

// Seeds write translations and handles without the events the product search index follows, so a ready
// index is refreshed in place; one that is not ready yet is filled when Medusa starts. Returns whether it ran.
export async function refreshProductSearchIndex(container: MedusaContainer): Promise<boolean> {
  const searchModule = container.resolve(Modules.SEARCH);
  const indexes = await searchModule.listIndexes();
  if (indexes.find((index) => index.name === "product")?.status !== "ready") {
    return false;
  }
  await searchModule.reindex({ index: "product", strategy: "in_place" });
  return true;
}

// Adds Lithuanian handles for records that have none yet, skipping a handle another record already holds;
// returns how many were added.
export async function seedLocalizedHandles(container: MedusaContainer, rows: SeedLocalizedHandle[]): Promise<number> {
  if (!rows.length) {
    return 0;
  }

  const localizedHandleService: LocalizedHandleModuleService = container.resolve(LOCALIZED_HANDLE_MODULE);
  const existing = await localizedHandleService.listLocalizedHandles(
    { locale_code: SEED_LOCALE, entity_type: [...new Set(rows.map((row) => row.entity_type))] },
    { select: ["entity_type", "entity_id", "handle"] }
  );
  const withHandle = new Set(existing.map((row) => row.entity_id));
  const takenHandles = new Set(existing.map((row) => `${row.entity_type}:${row.handle}`));
  const missing = rows.filter(
    (row) => !withHandle.has(row.entity_id) && !takenHandles.has(`${row.entity_type}:${row.handle}`)
  );

  if (missing.length) {
    await localizedHandleService.createLocalizedHandles(missing.map((row) => ({ ...row, locale_code: SEED_LOCALE })));
  }

  return missing.length;
}
