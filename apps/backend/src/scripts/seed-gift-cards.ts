import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  createProductTypesWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createTaxRatesWorkflow,
  updateProductsWorkflow,
} from "@medusajs/medusa/core-flows";
import { seedTranslations, type SeedTranslation } from "../lib/seed-translations";

// Sets up gift cards (the loyalty plugin, medusa-config.ts) for checkout:
// - Delivery: a "Digital" shipping profile with a free "Email delivery" option in every shipping service
//   zone. Medusa needs a shipping method for each profile in the cart, so checkout adds this option for
//   gift cards next to the shipping the customer picks for the other items. The storefront finds it by its
//   type code, EMAIL_DELIVERY_CODE (apps/storefront/shared/shipping.ts).
// - Tax: a "Gift card" product type taxed at 0% in every tax region. Selling a gift card is not a taxable
//   sale (VAT is charged when it is spent), and the plugin gives each card the line's pre-tax value, so a
//   taxed €25 card would cost €30.25.
// Every is_giftcard product gets the profile and the type.
// - Lithuanian: the email delivery options and their type get Lithuanian names (lt-LT, Translation Module).
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-gift-cards.ts
// Production image: docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-gift-cards.js
// Re-running is safe: everything is created only where missing. Run it again after adding gift card
// products, or give them the Digital profile and the Gift card type in the admin.

const EMAIL_DELIVERY_CODE = "email-delivery";
const DIGITAL_PROFILE_TYPE = "digital";
const FULFILLMENT_PROVIDER = "manual_manual";
const GIFT_CARD_PRODUCT_TYPE = "Gift card";
const GIFT_CARD_TAX_RATE_CODE = "GIFT-CARD";
const EMAIL_DELIVERY_LT = {
  name: "Pristatymas el. paštu",
  description: "Dovanų kortelių kodai siunčiami el. paštu pateikus užsakymą.",
};

type ServiceZone = { id: string; shipping_options?: ({ shipping_profile_id?: string | null; type?: { code?: string | null } | null } | null)[] | null };

export default async function seedGiftCards({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const created: string[] = [];

  const { data: profiles } = await query.graph({ entity: "shipping_profile", fields: ["id", "type"] });
  let profileId = profiles.find((profile) => profile.type === DIGITAL_PROFILE_TYPE)?.id;
  if (!profileId) {
    const { result } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: "Digital", type: DIGITAL_PROFILE_TYPE }] },
    });
    profileId = result[0].id;
    created.push("Digital shipping profile");
  }

  // Free in every currency the store sells in.
  const { data: stores } = await query.graph({ entity: "store", fields: ["supported_currencies.currency_code"] });
  const supportedCurrencies = (stores[0]?.supported_currencies ?? []) as ({ currency_code?: string | null } | null)[];
  const currencies = supportedCurrencies.flatMap((currency) => (currency?.currency_code ? [currency.currency_code] : []));

  const { data: fulfillmentSets } = await query.graph({
    entity: "fulfillment_set",
    fields: ["type", "service_zones.id", "service_zones.shipping_options.shipping_profile_id", "service_zones.shipping_options.type.code"],
    filters: { type: "shipping" },
  });
  const zonesWithoutOption = fulfillmentSets
    .flatMap((set) => (set.service_zones ?? []) as ServiceZone[])
    .filter((zone) => zone && !(zone.shipping_options ?? []).some((option) => option?.shipping_profile_id === profileId && option?.type?.code === EMAIL_DELIVERY_CODE));

  if (zonesWithoutOption.length) {
    await createShippingOptionsWorkflow(container).run({
      input: zonesWithoutOption.map((zone) => ({
        name: "Email delivery",
        price_type: "flat" as const,
        provider_id: FULFILLMENT_PROVIDER,
        service_zone_id: zone.id,
        shipping_profile_id: profileId,
        type: { label: "Email delivery", description: "Gift card codes are sent by email after the order is placed.", code: EMAIL_DELIVERY_CODE },
        prices: currencies.map((currency_code) => ({ currency_code, amount: 0 })),
        rules: [
          { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
          { attribute: "is_return", value: "false", operator: "eq" as const },
        ],
      })),
    });
    created.push(`${zonesWithoutOption.length} email delivery options`);
  }

  const { data: productTypes } = await query.graph({ entity: "product_type", fields: ["id"], filters: { value: GIFT_CARD_PRODUCT_TYPE } });
  let typeId = productTypes[0]?.id;
  if (!typeId) {
    const { result } = await createProductTypesWorkflow(container).run({ input: { product_types: [{ value: GIFT_CARD_PRODUCT_TYPE }] } });
    typeId = result[0].id;
    created.push("Gift card product type");
  }

  // Country tax regions (not provinces) without the 0% gift card rate.
  const { data: taxRegions } = await query.graph({
    entity: "tax_region",
    fields: ["id", "parent_id", "tax_rates.code"],
  });
  const regionsWithoutRate = taxRegions.filter(
    (region) =>
      !region.parent_id && !((region.tax_rates ?? []) as ({ code?: string | null } | null)[]).some((rate) => rate?.code === GIFT_CARD_TAX_RATE_CODE)
  );
  if (regionsWithoutRate.length) {
    await createTaxRatesWorkflow(container).run({
      input: regionsWithoutRate.map((region) => ({
        tax_region_id: region.id,
        name: "Gift card",
        code: GIFT_CARD_TAX_RATE_CODE,
        rate: 0,
        is_combinable: false,
        rules: [{ reference: "product_type", reference_id: typeId }],
      })),
    });
    created.push(`${regionsWithoutRate.length} gift card tax rates`);
  }

  const { data: giftCardProducts } = await query.graph({
    entity: "product",
    fields: ["id", "type_id"],
    filters: { is_giftcard: true },
  });
  // Read the product-shipping profile link itself: the generated query types only add a `shipping_profile`
  // field to Product when the full module config (apps/backend/.env) is present, so a build without it,
  // such as CI or the Docker image, would not compile `product.shipping_profile`.
  const { data: profileLinks } = giftCardProducts.length
    ? await query.graph({
        entity: "product_shipping_profile",
        fields: ["product_id", "shipping_profile_id"],
        filters: { product_id: giftCardProducts.map((product) => product.id) },
      })
    : { data: [] };
  const profileIdByProduct = new Map(profileLinks.map((link) => [link.product_id, link.shipping_profile_id]));
  const productsToUpdate = giftCardProducts.filter(
    (product) => profileIdByProduct.get(product.id) !== profileId || product.type_id !== typeId
  );
  if (productsToUpdate.length) {
    await updateProductsWorkflow(container).run({
      input: { selector: { id: productsToUpdate.map((product) => product.id) }, update: { shipping_profile_id: profileId, type_id: typeId } },
    });
    created.push(`${productsToUpdate.length} gift card products given the Digital profile and Gift card type`);
  }

  // Lithuanian names for the email delivery options and their shared type, where they have none yet.
  const { data: emailOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "shipping_option_type_id"],
    filters: { type: { code: EMAIL_DELIVERY_CODE } },
  });
  const typeIds = [...new Set(emailOptions.flatMap((option) => (option.shipping_option_type_id ? [option.shipping_option_type_id] : [])))];
  const translationRows: SeedTranslation[] = [
    ...emailOptions.map((option) => ({ reference: "shipping_option", reference_id: option.id, translations: { name: EMAIL_DELIVERY_LT.name } })),
    ...typeIds.map((id) => ({
      reference: "shipping_option_type",
      reference_id: id,
      translations: { label: EMAIL_DELIVERY_LT.name, description: EMAIL_DELIVERY_LT.description },
    })),
  ];
  const translationCount = await seedTranslations(container, translationRows);
  if (translationCount) {
    created.push(`${translationCount} Lithuanian translations`);
  }

  logger.info(created.length ? `Gift cards set up: ${created.join(", ")}.` : "Gift cards already set up.");
}
