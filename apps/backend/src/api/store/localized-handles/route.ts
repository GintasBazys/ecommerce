import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { HANDLE_SOURCES, LOCALIZED_HANDLE_ENTITY_TYPES } from "../../../lib/localized-handles";
import { LOCALIZED_HANDLE_MODULE } from "../../../modules/localized-handle";
import type LocalizedHandleModuleService from "../../../modules/localized-handle/service";
import { DEFAULT_SHOP_LANGUAGE } from "../../../lib/locales";

export const GetStoreLocalizedHandleSchema = z.object({
  entity_type: z.enum(LOCALIZED_HANDLE_ENTITY_TYPES),
  handle: z.string().trim().min(1).max(200),
});

type GetStoreLocalizedHandleQuery = z.infer<typeof GetStoreLocalizedHandleSchema>;

// Finds the record a URL handle names, by its own handle or by its handle in any locale, and returns the
// record's handle in every locale that has one. The storefront fetches the record by `handles["en-US"]`
// (its own handle), redirects to the handle for the page's locale, and links the other languages' pages.
// The answer has no `id` key on purpose, so localizeStoreHandles leaves it alone.
export async function GET(req: MedusaRequest<unknown, GetStoreLocalizedHandleQuery>, res: MedusaResponse) {
  const { entity_type, handle } = req.validatedQuery;
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const localizedHandleService: LocalizedHandleModuleService = req.scope.resolve(LOCALIZED_HANDLE_MODULE);
  const source = HANDLE_SOURCES[entity_type];

  const [localized] = await localizedHandleService.listLocalizedHandles(
    { entity_type, handle },
    { select: ["entity_id"], take: 1 }
  );

  const { data: records } = await query.graph({
    entity: source.entity,
    fields: ["id", source.field],
    filters: {
      ...source.visibleFilters,
      ...(localized ? { id: localized.entity_id } : { [source.field]: handle }),
    },
    pagination: { take: 1 },
  });
  const record = records[0] as Record<string, string> | undefined;

  if (!record) {
    res.status(404).json({ type: "not_found", message: "No record has this handle" });
    return;
  }

  const rows = await localizedHandleService.listLocalizedHandles(
    { entity_id: record.id },
    { select: ["locale_code", "handle"] }
  );

  res.status(200).json({
    entity_type,
    entity_id: record.id,
    handles: {
      [DEFAULT_SHOP_LANGUAGE]: record[source.field],
      ...Object.fromEntries(rows.map((row) => [row.locale_code, row.handle])),
    },
  });
}
