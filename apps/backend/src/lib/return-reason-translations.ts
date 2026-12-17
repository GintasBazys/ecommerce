import type { MedusaRequestHandler } from "@medusajs/framework/http";
import { applyTranslations, ContainerRegistrationKeys } from "@medusajs/framework/utils";

// Medusa stores return reason translations (Translation Module) but its GET /store/return-reasons does
// not apply them, so this wraps the response and puts in the reasons' text for the request's locale
// (`?locale=` or the x-medusa-locale header). A failed lookup leaves the original text.
export const translateStoreReturnReasons: MedusaRequestHandler = (req, res, next) => {
  const localeCode = req.locale;

  if (!localeCode) {
    next();
    return;
  }

  const send = res.json.bind(res);

  res.json = ((body: unknown) => {
    const reasons = (body as { return_reasons?: unknown } | null)?.return_reasons;
    if (res.statusCode >= 400 || !Array.isArray(reasons) || !reasons.length) {
      return send(body);
    }

    applyTranslations({ localeCode, objects: reasons as Record<string, unknown>[], container: req.scope }).then(
      () => send(body),
      (error: unknown) => {
        req.scope
          .resolve(ContainerRegistrationKeys.LOGGER)
          .warn(`Could not translate return reasons: ${error instanceof Error ? error.message : String(error)}`);
        send(body);
      }
    );

    return res;
  }) as typeof res.json;

  next();
};
