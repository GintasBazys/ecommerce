import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { z } from "@medusajs/framework/zod";
import { LOCALIZED_HANDLE_ENTITY_TYPES } from "../../../lib/localized-handles";
import { LOCALIZED_HANDLE_MODULE } from "../../../modules/localized-handle";
import type LocalizedHandleModuleService from "../../../modules/localized-handle/service";
import { setLocalizedHandlesWorkflow } from "../../../workflows/set-localized-handles";
import { DEFAULT_SHOP_LANGUAGE } from "../../../lib/locales";

export const GetAdminLocalizedHandlesSchema = z.object({
  entity_type: z.enum(LOCALIZED_HANDLE_ENTITY_TYPES),
  entity_id: z.string().min(1),
});

type GetAdminLocalizedHandlesQuery = z.infer<typeof GetAdminLocalizedHandlesSchema>;

export const PostAdminLocalizedHandlesSchema = z.object({
  entity_type: z.enum(LOCALIZED_HANDLE_ENTITY_TYPES),
  entity_id: z.string().min(1),
  // Locale code to handle; an empty string removes it.
  handles: z.record(z.string().min(2).max(35), z.string().trim().max(200)),
});

type PostAdminLocalizedHandlesBody = z.infer<typeof PostAdminLocalizedHandlesSchema>;

async function readHandles(req: AuthenticatedMedusaRequest, entityId: string) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY);
  const localizedHandleService: LocalizedHandleModuleService = req.scope.resolve(LOCALIZED_HANDLE_MODULE);

  const [{ data: stores }, rows] = await Promise.all([
    query.graph({ entity: "store", fields: ["supported_locales.locale_code"] }),
    localizedHandleService.listLocalizedHandles({ entity_id: entityId }, { select: ["locale_code", "handle"] }),
  ]);

  // The store's languages other than the one the record's own handle is in.
  // Typed here because Medusa's generated query types (.medusa/types) are absent in CI.
  const supportedLocales = (stores[0]?.supported_locales ?? []) as ({ locale_code?: string | null } | null)[];
  const locales = supportedLocales
    .map((locale) => locale?.locale_code)
    .filter((code): code is string => Boolean(code) && code !== DEFAULT_SHOP_LANGUAGE);

  return {
    locales,
    handles: Object.fromEntries(rows.map((row) => [row.locale_code, row.handle])),
  };
}

// A record's handles in the store's other languages.
export async function GET(req: AuthenticatedMedusaRequest<unknown, GetAdminLocalizedHandlesQuery>, res: MedusaResponse) {
  res.status(200).json(await readHandles(req, req.validatedQuery.entity_id));
}

// Sets a record's handles in other languages.
export async function POST(req: AuthenticatedMedusaRequest<PostAdminLocalizedHandlesBody>, res: MedusaResponse) {
  await setLocalizedHandlesWorkflow(req.scope).run({ input: req.validatedBody });

  res.status(200).json(await readHandles(req, req.validatedBody.entity_id));
}
