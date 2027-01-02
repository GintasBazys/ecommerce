import type { MedusaRequestHandler } from "@medusajs/framework/http";
import type { MedusaContainer } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, isObject, MedusaError } from "@medusajs/framework/utils";
import { LOCALIZED_HANDLE_MODULE } from "../modules/localized-handle";
import type LocalizedHandleModuleService from "../modules/localized-handle/service";
import { DEFAULT_SHOP_LANGUAGE } from "./locales";

// Records whose URL handle can differ per locale (src/modules/localized-handle). Medusa's Translation Module
// translates their text but not their handle, so the handle lives in its own module.
export const LOCALIZED_HANDLE_ENTITY_TYPES = ["product", "product_category", "blog_post", "blog_category"] as const;
export type LocalizedHandleEntityType = (typeof LOCALIZED_HANDLE_ENTITY_TYPES)[number];

// Lowercase words joined by single hyphens, like Medusa's own product handles: "medusa-dzemperis".
export const HANDLE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Where each record type keeps its own handle, and which records the storefront may look up by it.
export const HANDLE_SOURCES: Record<
  LocalizedHandleEntityType,
  { entity: string; field: "handle" | "slug"; visibleFilters: Record<string, unknown> }
> = {
  product: { entity: "product", field: "handle", visibleFilters: { status: "published" } },
  product_category: { entity: "product_category", field: "handle", visibleFilters: { is_active: true, is_internal: false } },
  blog_post: { entity: "blog_post", field: "slug", visibleFilters: { status: "published" } },
  blog_category: { entity: "blog_category", field: "slug", visibleFilters: { is_active: true } },
};

// Refuses records whose own handle is another record's localized one: a URL must name one record. The reverse is
// checked when a localized handle is saved (src/workflows/steps/set-localized-handles.ts).
export async function assertOwnHandlesFree(
  container: MedusaContainer,
  entityType: LocalizedHandleEntityType,
  records: { id?: string; handle?: string | null }[]
): Promise<void> {
  const handles = records.flatMap(({ handle }) => (handle ? [handle] : []));
  if (!handles.length) {
    return;
  }

  const service: LocalizedHandleModuleService = container.resolve(LOCALIZED_HANDLE_MODULE);
  const taken = await service.listLocalizedHandles(
    { entity_type: entityType, handle: handles },
    { select: ["entity_id", "locale_code", "handle"] }
  );
  const clash = taken.find((row) => records.some(({ id, handle }) => handle === row.handle && id !== row.entity_id));

  if (clash) {
    throw new MedusaError(
      MedusaError.Types.DUPLICATE_ERROR,
      `Another ${entityType} already uses the handle "${clash.handle}" in ${clash.locale_code}.`
    );
  }
}

type LocalizedHandleRow = { entity_id: string; handle: string };

const ID_BATCH_SIZE = 500;

// Calls `visit` on every object in `value`, at any depth, except inside metadata (which is free-form and never
// holds records).
function forEachRecord(value: unknown, visit: (record: Record<string, unknown>) => void): void {
  if (Array.isArray(value)) {
    value.forEach((item) => forEachRecord(item, visit));
    return;
  }

  if (!isObject(value)) {
    return;
  }

  const record = value as Record<string, unknown>;
  visit(record);

  for (const [key, child] of Object.entries(record)) {
    if (key !== "metadata") {
      forEachRecord(child, visit);
    }
  }
}

// A record with a handle (products, categories) or slug (blog) of its own, which may have a localized one.
function ownHandleId(record: Record<string, unknown>): string | undefined {
  return typeof record.id === "string" && record.id && (typeof record.handle === "string" || typeof record.slug === "string")
    ? record.id
    : undefined;
}

// A cart or order line item, which names its product by id and handle.
function lineItemProductId(record: Record<string, unknown>): string | undefined {
  return typeof record.product_id === "string" && record.product_id && typeof record.product_handle === "string"
    ? record.product_id
    : undefined;
}

// Swaps each record's handle (products, categories) or slug (blog) for its localized one, and a line item's
// product_handle for its product's. Records without a localized handle keep their own.
export function replaceLocalizedHandles(value: unknown, handlesById: Map<string, string>): void {
  forEachRecord(value, (record) => {
    const ownId = ownHandleId(record);
    const localizedHandle = ownId ? handlesById.get(ownId) : undefined;

    if (localizedHandle) {
      record[typeof record.handle === "string" ? "handle" : "slug"] = localizedHandle;
    }

    const productId = lineItemProductId(record);
    const productHandle = productId ? handlesById.get(productId) : undefined;

    if (productHandle) {
      record.product_handle = productHandle;
    }
  });
}

// Gives every record in `body` its handle in `localeCode`, in place, the way Medusa's applyTranslations gives
// it translated text. Records with a handle are found anywhere in the body, so one call covers a whole response.
export async function applyLocalizedHandles({
  localeCode,
  body,
  container,
}: {
  localeCode: string | undefined;
  body: unknown;
  container: MedusaContainer;
}): Promise<void> {
  if (!localeCode || localeCode === DEFAULT_SHOP_LANGUAGE) {
    return;
  }

  // Only records whose handle replaceLocalizedHandles could swap: carts, addresses, prices and variants have
  // none, so a response without handles makes no query.
  const ids = new Set<string>();
  forEachRecord(body, (record) => {
    for (const id of [ownHandleId(record), lineItemProductId(record)]) {
      if (id) {
        ids.add(id);
      }
    }
  });

  if (!ids.size) {
    return;
  }

  const localizedHandleService: LocalizedHandleModuleService = container.resolve(LOCALIZED_HANDLE_MODULE);
  const allIds = [...ids];
  const handlesById = new Map<string, string>();

  for (let start = 0; start < allIds.length; start += ID_BATCH_SIZE) {
    const rows: LocalizedHandleRow[] = await localizedHandleService.listLocalizedHandles(
      { entity_id: allIds.slice(start, start + ID_BATCH_SIZE), locale_code: localeCode },
      { select: ["entity_id", "handle"] }
    );

    rows.forEach((row) => handlesById.set(row.entity_id, row.handle));
  }

  if (handlesById.size) {
    replaceLocalizedHandles(body, handlesById);
  }
}

// Store middleware: every JSON response leaves with handles in the request's locale (req.locale, from
// ?locale= or x-medusa-locale), so storefront links point at localized URLs without each route doing it.
// Errors pass through untouched; if the lookup fails the response keeps the original handles.
export const localizeStoreHandles: MedusaRequestHandler = (req, res, next) => {
  const localeCode = req.locale;

  if (!localeCode || localeCode === DEFAULT_SHOP_LANGUAGE) {
    next();
    return;
  }

  const send = res.json.bind(res);

  res.json = ((body: unknown) => {
    if (res.statusCode >= 400 || !isObject(body)) {
      return send(body);
    }

    applyLocalizedHandles({ localeCode, body, container: req.scope }).then(
      () => send(body),
      (error: unknown) => {
        req.scope
          .resolve(ContainerRegistrationKeys.LOGGER)
          .warn(`Could not apply localized handles: ${error instanceof Error ? error.message : String(error)}`);
        send(body);
      }
    );

    return res;
  }) as typeof res.json;

  next();
};
