import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import { createReturnReasonsWorkflow, createShippingOptionsWorkflow } from "@medusajs/medusa/core-flows";
import { assignReturnLocationWorkflow } from "../workflows/review-return";

// Seeds what customer return requests need: the return reasons shoppers choose from, and a free
// return shipping option next to the outbound ones (run seed-catalog.ts first).
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-returns.ts
// Production image: docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-returns.js
// Re-running is safe: reasons are matched by value, and the option is only created when the shop has
// no return option at all, so anything edited in the admin is kept.
// It also gives open returns requested before the location fix their stock location, so they can be received.

const CURRENCY = "eur";
const FULFILLMENT_PROVIDER = "manual_manual";

const returnReasons = [
  { value: "wrong_size", label: "Wrong size or fit" },
  { value: "not_as_described", label: "Not as described" },
  { value: "damaged_or_defective", label: "Damaged or defective" },
  { value: "changed_mind", label: "Changed my mind" },
  { value: "other", label: "Other" },
];

type RuleLike = { attribute?: string | null; value?: unknown } | null;

const isReturnOption = (rules: readonly RuleLike[] | null | undefined) =>
  (rules ?? []).some((rule) => rule?.attribute === "is_return" && String(rule.value) === "true");

export default async function seedReturns({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const created: string[] = [];

  const { data: existingReasons } = await query.graph({ entity: "return_reason", fields: ["value"] });
  const existingValues = new Set(existingReasons.map((reason) => reason.value));
  const missingReasons = returnReasons.filter((reason) => !existingValues.has(reason.value));
  if (missingReasons.length) {
    await createReturnReasonsWorkflow(container).run({ input: { data: missingReasons } });
    created.push(`${missingReasons.length} return reasons`);
  }

  // The return option lives in the same service zone as the outbound options, so the workflow can
  // find the warehouse the parcel goes back to through the zone's fulfillment set.
  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "service_zone_id", "shipping_profile_id", "rules.attribute", "rules.value"],
  });
  const hasReturnOption = shippingOptions.some((option) => isReturnOption(option.rules));
  const outbound = shippingOptions.find((option) => !isReturnOption(option.rules));
  if (!hasReturnOption && !outbound) {
    logger.warn("No shipping options found: run seed-catalog.ts first, then this script again.");
  } else if (!hasReturnOption && outbound) {
    const { data: regions } = await query.graph({ entity: "region", fields: ["id", "currency_code"] });
    await createShippingOptionsWorkflow(container).run({
      input: [
        {
          name: "Free return",
          price_type: "flat",
          provider_id: FULFILLMENT_PROVIDER,
          service_zone_id: outbound.service_zone_id,
          shipping_profile_id: outbound.shipping_profile_id,
          type: { label: "Free return", description: "Send items back to our warehouse at no cost.", code: "free-return" },
          prices: [
            { currency_code: CURRENCY, amount: 0 },
            ...regions.filter((region) => region.currency_code === CURRENCY).map((region) => ({ region_id: region.id, amount: 0 })),
          ],
          rules: [
            { attribute: "enabled_in_store", value: "true", operator: "eq" },
            { attribute: "is_return", value: "true", operator: "eq" },
          ],
        },
      ],
    });
    created.push("free return shipping option");
  }

  const { data: openReturns } = await query.graph({
    entity: "return",
    fields: ["id", "location_id"],
    filters: { status: "requested" },
  });
  for (const orderReturn of openReturns.filter((entry) => !entry.location_id)) {
    const { result } = await assignReturnLocationWorkflow(container).run({ input: { return_id: orderReturn.id } });
    if (result) {
      created.push(`stock location on return ${orderReturn.id}`);
    }
  }

  logger.info(created.length ? `Returns seeded: created ${created.join(", ")}.` : "Returns seeded: everything already existed, nothing created.");
}
