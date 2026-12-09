import { CreateProductWorkflowInputDTO, ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys, Modules, ProductStatus } from "@medusajs/framework/utils";
import {
  createInventoryLevelsWorkflow,
  createPriceListsWorkflow,
  createProductCategoriesWorkflow,
  createProductsWorkflow,
  createRegionsWorkflow,
  createSalesChannelsWorkflow,
  createShippingOptionsWorkflow,
  createShippingProfilesWorkflow,
  createStockLocationsWorkflow,
  createTaxRegionsWorkflow,
  linkSalesChannelsToStockLocationWorkflow,
  updateStoresWorkflow,
} from "@medusajs/medusa/core-flows";

// Seeds a sample catalog and everything checkout needs: EUR, a "Europe" region, tax regions, a
// warehouse with standard and express shipping, product categories, products with stock, and a sale
// price list for the special offers page.
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-catalog.ts
// Production image: docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-catalog.js
// Re-running is safe: whatever already exists (matched by handle, title or country) is kept, so
// settings made in the admin are never overwritten.
//
// Category handles match the homepage banners (seed-home-content.ts). Images are Medusa's public demo
// images, which the storefront is allowed to optimize.

const CURRENCY = "eur";
const REGION_NAME = "Europe";
// Prices include VAT, as shoppers in these countries expect.
const TAX_RATES: Record<string, number> = { lt: 21, lv: 21, ee: 24, fi: 25.5, pl: 23, de: 19 };
const COUNTRIES = Object.keys(TAX_RATES);
const STRIPE_PAYMENT_PROVIDER = "pp_stripe_stripe";
const FULFILLMENT_PROVIDER = "manual_manual";
const STOCK_PER_VARIANT = 100;
const SALE_PRICE_LIST_TITLE = "Seasonal sale";
const IMAGE_BASE = "https://medusa-public-images.s3.eu-west-1.amazonaws.com";

type CategorySeed = { handle: string; name: string; description: string; parent?: string };

const categories: CategorySeed[] = [
  { handle: "shirts", name: "Shirts", description: "T-shirts and tops for every day." },
  { handle: "t-shirts", name: "T-shirts", description: "Soft cotton T-shirts.", parent: "shirts" },
  { handle: "sweatshirts", name: "Sweatshirts", description: "Warm sweatshirts and hoodies." },
  { handle: "pants", name: "Pants", description: "Sweatpants and shorts." },
  { handle: "shorts", name: "Shorts", description: "Shorts for warm days.", parent: "pants" },
  { handle: "merch", name: "Merch", description: "Mugs and other Medusa merch." },
];

type ProductSeed = {
  handle: string;
  title: string;
  description: string;
  categories: string[];
  images: string[];
  weight: number;
  price: number;
  // Sale price for the seeded sale price list, below the regular price.
  salePrice?: number;
  options: { title: string; values: string[] }[];
  skuPrefix: string;
};

const SIZES = ["S", "M", "L", "XL"];

const products: ProductSeed[] = [
  {
    handle: "medusa-t-shirt",
    title: "Medusa T-Shirt",
    description: "A classic cotton T-shirt with a relaxed fit, printed with the Medusa logo.",
    categories: ["shirts", "t-shirts"],
    images: ["tee-black-front", "tee-black-back", "tee-white-front", "tee-white-back"],
    weight: 200,
    price: 19,
    options: [
      { title: "Size", values: SIZES },
      { title: "Color", values: ["Black", "White"] },
    ],
    skuPrefix: "TSHIRT",
  },
  {
    handle: "medusa-sweatshirt",
    title: "Medusa Sweatshirt",
    description: "A heavyweight sweatshirt with a brushed inside, ribbed cuffs and a vintage wash.",
    categories: ["sweatshirts"],
    images: ["sweatshirt-vintage-front", "sweatshirt-vintage-back"],
    weight: 500,
    price: 45,
    salePrice: 36,
    options: [{ title: "Size", values: SIZES }],
    skuPrefix: "SWEATSHIRT",
  },
  {
    handle: "medusa-sweatpants",
    title: "Medusa Sweatpants",
    description: "Cotton sweatpants with an elastic waist and tapered legs, made for lounging and errands alike.",
    categories: ["pants"],
    images: ["sweatpants-gray-front", "sweatpants-gray-back"],
    weight: 450,
    price: 39,
    options: [{ title: "Size", values: SIZES }],
    skuPrefix: "SWEATPANTS",
  },
  {
    handle: "medusa-shorts",
    title: "Medusa Shorts",
    description: "Lightweight shorts with side pockets and a drawstring waist.",
    categories: ["pants", "shorts"],
    images: ["shorts-vintage-front", "shorts-vintage-back"],
    weight: 250,
    price: 29,
    salePrice: 22,
    options: [{ title: "Size", values: SIZES }],
    skuPrefix: "SHORTS",
  },
  {
    handle: "medusa-coffee-mug",
    title: "Medusa Coffee Mug",
    description: "A 330 ml ceramic mug for coffee, tea or pens. Dishwasher safe.",
    categories: ["merch"],
    images: ["coffee-mug"],
    weight: 400,
    price: 12,
    options: [{ title: "Size", values: ["One size"] }],
    skuPrefix: "MUG",
  },
];

type ShippingOptionSeed = { name: string; label: string; description: string; code: string; price: number };

const shippingOptions: ShippingOptionSeed[] = [
  { name: "Standard shipping", label: "Standard", description: "Delivered in 3-5 business days.", code: "standard", price: 4.99 },
  { name: "Express shipping", label: "Express", description: "Delivered in 1-2 business days.", code: "express", price: 9.99 },
];

// Relations from query.graph may hold nulls; this drops them and names the fields used here, which
// keeps the script typed even where Medusa's generated query types (.medusa/types) are absent, as in CI.
function present<T>(items: readonly (T | null | undefined)[] | null | undefined): T[] {
  return (items ?? []).filter((item): item is T => item !== null && item !== undefined);
}

// Every combination of option values, as variant titles and option maps.
function variantCombinations(options: ProductSeed["options"]): Record<string, string>[] {
  return options.reduce<Record<string, string>[]>(
    (combinations, option) =>
      combinations.flatMap((combination) => option.values.map((value) => ({ ...combination, [option.title]: value }))),
    [{}]
  );
}

function sku(product: ProductSeed, combination: Record<string, string>): string {
  return [product.skuPrefix, ...Object.values(combination).map((value) => value.toUpperCase().replace(/\s+/g, "-"))].join("-");
}

export default async function seedCatalog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);
  const link = container.resolve(ContainerRegistrationKeys.LINK);
  const fulfillmentModuleService = container.resolve(Modules.FULFILLMENT);
  const created: string[] = [];

  // Store: EUR as a supported currency, and a default sales channel for the products.
  const {
    data: [store],
  } = await query.graph({
    entity: "store",
    fields: ["id", "default_sales_channel_id", "supported_currencies.currency_code", "supported_currencies.is_default"],
  });

  let salesChannelId = store.default_sales_channel_id;
  if (!salesChannelId) {
    const { result } = await createSalesChannelsWorkflow(container).run({
      input: { salesChannelsData: [{ name: "Default Sales Channel" }] },
    });
    salesChannelId = result[0].id;
    created.push("sales channel");
  }

  const currencies = present<{ currency_code: string; is_default: boolean }>(store.supported_currencies).map(
    ({ currency_code, is_default }) => ({ currency_code, is_default })
  );
  const hasEur = currencies.some((currency) => currency.currency_code === CURRENCY);
  if (!hasEur || !store.default_sales_channel_id) {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: {
          default_sales_channel_id: salesChannelId,
          supported_currencies: hasEur
            ? currencies
            : [...currencies, { currency_code: CURRENCY, is_default: currencies.every((currency) => !currency.is_default) }],
        },
      },
    });
    if (!hasEur) {
      created.push("EUR currency");
    }
  }

  // Region: reuse one that already sells to Lithuania; otherwise create "Europe" with the countries
  // that no other region claims (a country belongs to one region only).
  const { data: regions } = await query.graph({ entity: "region", fields: ["id", "name", "countries.iso_2"] });
  const regionCountries = (region: { countries?: readonly ({ iso_2: string } | null)[] | null }) =>
    present(region.countries).map((country) => country.iso_2);
  const claimedCountries = new Set(regions.flatMap(regionCountries));
  let regionId = regions.find((region) => regionCountries(region).includes("lt"))?.id;
  if (!regionId) {
    const { result } = await createRegionsWorkflow(container).run({
      input: {
        regions: [
          {
            name: REGION_NAME,
            currency_code: CURRENCY,
            countries: COUNTRIES.filter((country) => !claimedCountries.has(country)),
            payment_providers: [STRIPE_PAYMENT_PROVIDER],
            is_tax_inclusive: true,
          },
        ],
      },
    });
    regionId = result[0].id;
    created.push(`region ${REGION_NAME}`);
  }

  // Tax regions for the seeded countries that have none yet.
  const { data: taxRegions } = await query.graph({ entity: "tax_region", fields: ["country_code"] });
  const taxedCountries = new Set(taxRegions.map((taxRegion) => taxRegion.country_code));
  const missingTaxCountries = COUNTRIES.filter((country) => !taxedCountries.has(country));
  if (missingTaxCountries.length) {
    await createTaxRegionsWorkflow(container).run({
      input: missingTaxCountries.map((country) => ({
        country_code: country,
        provider_id: "tp_system",
        default_tax_rate: { name: `${country.toUpperCase()} VAT`, code: `${country.toUpperCase()}-VAT`, rate: TAX_RATES[country] },
      })),
    });
    created.push(`${missingTaxCountries.length} tax regions`);
  }

  // Shipping profile: products and shipping options share the default one.
  const { data: shippingProfiles } = await query.graph({ entity: "shipping_profile", fields: ["id", "type"] });
  let shippingProfileId = shippingProfiles.find((profile) => profile.type === "default")?.id ?? shippingProfiles[0]?.id;
  if (!shippingProfileId) {
    const { result } = await createShippingProfilesWorkflow(container).run({
      input: { data: [{ name: "Default Shipping Profile", type: "default" }] },
    });
    shippingProfileId = result[0].id;
    created.push("shipping profile");
  }

  // Warehouse: reuse the first stock location, or create one in Vilnius.
  const { data: stockLocations } = await query.graph({
    entity: "stock_location",
    fields: ["id", "sales_channels.id", "fulfillment_providers.id"],
  });
  const existingLocation = stockLocations[0];
  let stockLocationId = existingLocation?.id;
  if (!stockLocationId) {
    const { result } = await createStockLocationsWorkflow(container).run({
      input: { locations: [{ name: "Vilnius warehouse", address: { city: "Vilnius", country_code: "LT", address_1: "" } }] },
    });
    stockLocationId = result[0].id;
    created.push("stock location");
  }

  if (!present<{ id: string }>(existingLocation?.sales_channels).some((channel) => channel.id === salesChannelId)) {
    await linkSalesChannelsToStockLocationWorkflow(container).run({ input: { id: stockLocationId, add: [salesChannelId] } });
  }
  if (!present<{ id: string }>(existingLocation?.fulfillment_providers).some((provider) => provider.id === FULFILLMENT_PROVIDER)) {
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
      [Modules.FULFILLMENT]: { fulfillment_provider_id: FULFILLMENT_PROVIDER },
    });
  }

  // Shipping options, only when the shop has none at all, so options set up in the admin stay as they are.
  const { data: existingShippingOptions } = await query.graph({ entity: "shipping_option", fields: ["id"] });
  if (!existingShippingOptions.length) {
    const fulfillmentSet = await fulfillmentModuleService.createFulfillmentSets({
      name: "Vilnius warehouse delivery",
      type: "shipping",
      service_zones: [{ name: REGION_NAME, geo_zones: COUNTRIES.map((country) => ({ type: "country" as const, country_code: country })) }],
    });
    await link.create({
      [Modules.STOCK_LOCATION]: { stock_location_id: stockLocationId },
      [Modules.FULFILLMENT]: { fulfillment_set_id: fulfillmentSet.id },
    });
    await createShippingOptionsWorkflow(container).run({
      input: shippingOptions.map((option) => ({
        name: option.name,
        price_type: "flat" as const,
        provider_id: FULFILLMENT_PROVIDER,
        service_zone_id: fulfillmentSet.service_zones[0].id,
        shipping_profile_id: shippingProfileId,
        type: { label: option.label, description: option.description, code: option.code },
        prices: [
          { currency_code: CURRENCY, amount: option.price },
          { region_id: regionId, amount: option.price },
        ],
        rules: [
          { attribute: "enabled_in_store", value: "true", operator: "eq" as const },
          { attribute: "is_return", value: "false", operator: "eq" as const },
        ],
      })),
    });
    created.push(`${shippingOptions.length} shipping options`);
  }

  // Categories: parents first, so children can point at them.
  const { data: existingCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
    filters: { handle: categories.map((category) => category.handle) },
  });
  const categoryIds = new Map(existingCategories.map((category) => [category.handle, category.id]));
  const categoriesBefore = categoryIds.size;
  for (const level of [categories.filter((category) => !category.parent), categories.filter((category) => category.parent)]) {
    const missing = level.filter((category) => !categoryIds.has(category.handle));
    if (!missing.length) {
      continue;
    }
    const { result } = await createProductCategoriesWorkflow(container).run({
      input: {
        product_categories: missing.map((category, index) => ({
          name: category.name,
          handle: category.handle,
          description: category.description,
          is_active: true,
          rank: index,
          parent_category_id: category.parent ? categoryIds.get(category.parent) : null,
        })),
      },
    });
    result.forEach((category) => categoryIds.set(category.handle, category.id));
  }
  if (categoryIds.size > categoriesBefore) {
    created.push(`${categoryIds.size - categoriesBefore} categories`);
  }

  // Products: only handles that do not exist yet.
  const { data: existingProducts } = await query.graph({
    entity: "product",
    fields: ["handle"],
    filters: { handle: products.map((product) => product.handle) },
  });
  const existingHandles = new Set(existingProducts.map((product) => product.handle));
  const newProducts = products.filter((product) => !existingHandles.has(product.handle));

  if (newProducts.length) {
    const { result: createdProducts } = await createProductsWorkflow(container).run({
      input: {
        products: newProducts.map(
          (product): CreateProductWorkflowInputDTO => ({
            title: product.title,
            handle: product.handle,
            description: product.description,
            status: ProductStatus.PUBLISHED,
            discountable: true,
            weight: product.weight,
            thumbnail: `${IMAGE_BASE}/${product.images[0]}.png`,
            images: product.images.map((image) => ({ url: `${IMAGE_BASE}/${image}.png` })),
            category_ids: product.categories.map((handle) => categoryIds.get(handle)).filter((id): id is string => Boolean(id)),
            shipping_profile_id: shippingProfileId,
            sales_channels: [{ id: salesChannelId }],
            options: product.options,
            variants: variantCombinations(product.options).map((combination) => ({
              title: Object.values(combination).join(" / "),
              sku: sku(product, combination),
              options: combination,
              manage_inventory: true,
              prices: [{ currency_code: CURRENCY, amount: product.price }],
            })),
          })
        ),
      },
    });
    created.push(`${createdProducts.length} products`);

    // Stock at the warehouse for every new variant.
    const newSkus = newProducts.flatMap((product) => variantCombinations(product.options).map((combination) => sku(product, combination)));
    const { data: inventoryItems } = await query.graph({
      entity: "inventory_item",
      fields: ["id", "location_levels.location_id"],
      filters: { sku: newSkus },
    });
    const missingLevels = inventoryItems.filter(
      (item) => !present<{ location_id: string }>(item.location_levels).some((level) => level.location_id === stockLocationId)
    );
    if (missingLevels.length) {
      await createInventoryLevelsWorkflow(container).run({
        input: {
          inventory_levels: missingLevels.map((item) => ({
            inventory_item_id: item.id,
            location_id: stockLocationId,
            stocked_quantity: STOCK_PER_VARIANT,
          })),
        },
      });
    }
  }

  // Sale price list for the special offers page, once. New price lists are of type "sale" by default.
  const { data: existingPriceLists } = await query.graph({
    entity: "price_list",
    fields: ["id"],
    filters: { title: SALE_PRICE_LIST_TITLE },
  });
  const saleProducts = products.filter((product) => product.salePrice !== undefined);
  if (!existingPriceLists.length && saleProducts.length) {
    const { data: saleVariants } = await query.graph({
      entity: "product_variant",
      fields: ["id", "product.handle"],
      filters: { sku: saleProducts.flatMap((product) => variantCombinations(product.options).map((combination) => sku(product, combination))) },
    });
    const salePrices = new Map(saleProducts.map((product) => [product.handle, product.salePrice as number]));
    await createPriceListsWorkflow(container).run({
      input: {
        price_lists_data: [
          {
            title: SALE_PRICE_LIST_TITLE,
            description: "Discounts shown on the special offers page.",
            status: "active",
            prices: saleVariants.flatMap((variant) => {
              const amount = variant.product?.handle ? salePrices.get(variant.product.handle) : undefined;
              return amount === undefined ? [] : [{ variant_id: variant.id, currency_code: CURRENCY, amount }];
            }),
          },
        ],
      },
    });
    created.push("sale price list");
  }

  logger.info(created.length ? `Catalog seeded: created ${created.join(", ")}.` : "Catalog seeded: everything already existed, nothing created.");
}
