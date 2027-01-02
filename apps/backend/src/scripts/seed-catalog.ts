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
import { refreshProductSearchIndex, seedLocalizedHandles, seedTranslations, type SeedTranslation } from "../lib/seed-translations";
import { SHOP_LANGUAGES } from "../lib/locales";

// Seeds a sample catalog and everything checkout needs: EUR, a "Europe" region, tax regions, a
// warehouse with standard and express shipping, product categories, products with stock, and a sale
// price list for the special offers page.
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/seed-catalog.ts
// Production image: docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/seed-catalog.js
// Re-running is safe: whatever already exists (matched by handle, title or country) is kept, so
// settings made in the admin are never overwritten.
//
// Prices include VAT, as shoppers in these countries expect: €45 is what they pay. The setting is made for EUR only
// while the shop has no prices yet, because changing it later changes what shoppers pay for everything.
//
// Category handles match the homepage banners (seed-home-content.ts). Images are Medusa's public demo
// images, which the storefront is allowed to optimize.
//
// Lithuanian: the store gets en-US and lt-LT as its languages, and categories, products, their options and
// variants, shipping options and the region get Lithuanian text (Translation Module) and categories and
// products a Lithuanian handle (src/modules/localized-handle). Only missing ones are added.

const CURRENCY = "eur";
const REGION_NAME = "Europe";
const TAX_RATES: Record<string, number> = { lt: 21, lv: 21, ee: 24, fi: 25.5, pl: 23, de: 19 };
const COUNTRIES = Object.keys(TAX_RATES);
const STRIPE_PAYMENT_PROVIDER = "pp_stripe_stripe";
const FULFILLMENT_PROVIDER = "manual_manual";
const STOCK_PER_VARIANT = 100;
const SALE_PRICE_LIST_TITLE = "Seasonal sale";
const IMAGE_BASE = "https://medusa-public-images.s3.eu-west-1.amazonaws.com";

const STORE_LOCALES = Object.values(SHOP_LANGUAGES);

type CategoryText = { handle: string; name: string; description: string };
type CategorySeed = CategoryText & { parent?: string; lt: CategoryText };

const categories: CategorySeed[] = [
  {
    handle: "shirts",
    name: "Shirts",
    description: "T-shirts and tops for every day.",
    lt: { handle: "marskiniai", name: "Marškiniai", description: "Marškinėliai ir palaidinės kiekvienai dienai." },
  },
  {
    handle: "t-shirts",
    name: "T-shirts",
    description: "Soft cotton T-shirts.",
    parent: "shirts",
    lt: { handle: "marskineliai", name: "Marškinėliai", description: "Minkšti medvilniniai marškinėliai." },
  },
  {
    handle: "sweatshirts",
    name: "Sweatshirts",
    description: "Warm sweatshirts and hoodies.",
    lt: { handle: "dzemperiai", name: "Džemperiai", description: "Šilti džemperiai ir džemperiai su gobtuvu." },
  },
  {
    handle: "pants",
    name: "Pants",
    description: "Sweatpants and shorts.",
    lt: { handle: "kelnes", name: "Kelnės", description: "Sportinės kelnės ir šortai." },
  },
  {
    handle: "shorts",
    name: "Shorts",
    description: "Shorts for warm days.",
    parent: "pants",
    lt: { handle: "sortai", name: "Šortai", description: "Šortai šiltoms dienoms." },
  },
  {
    handle: "merch",
    name: "Merch",
    description: "Mugs and other Medusa merch.",
    lt: { handle: "atributika", name: "Atributika", description: "Puodeliai ir kita Medusa atributika." },
  },
];

type ProductSeed = {
  handle: string;
  title: string;
  description: string;
  lt: { handle: string; title: string; description: string };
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
    lt: {
      handle: "medusa-marskineliai",
      title: "Medusa marškinėliai",
      description: "Klasikiniai laisvo kirpimo medvilniniai marškinėliai su Medusa logotipu.",
    },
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
    lt: {
      handle: "medusa-dzemperis",
      title: "Medusa džemperis",
      description: "Storas džemperis su pašiaušta vidine puse, rantytais rankogaliais ir senovinio skalbimo efektu.",
    },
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
    lt: {
      handle: "medusa-sportines-kelnes",
      title: "Medusa sportinės kelnės",
      description: "Medvilninės sportinės kelnės su elastiniu juosmeniu ir siaurėjančiomis klešnėmis: tinka ir poilsiui, ir reikalams mieste.",
    },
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
    lt: {
      handle: "medusa-sortai",
      title: "Medusa šortai",
      description: "Lengvi šortai su šoninėmis kišenėmis ir juosmeniu su raišteliu.",
    },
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
    lt: {
      handle: "medusa-kavos-puodelis",
      title: "Medusa kavos puodelis",
      description: "330 ml keraminis puodelis kavai, arbatai ar pieštukams. Galima plauti indaplovėje.",
    },
    categories: ["merch"],
    images: ["coffee-mug"],
    weight: 400,
    price: 12,
    options: [{ title: "Size", values: ["One size"] }],
    skuPrefix: "MUG",
  },
];

type ShippingOptionText = { name: string; label: string; description: string };
type ShippingOptionSeed = ShippingOptionText & { code: string; price: number; lt: ShippingOptionText };

const shippingOptions: ShippingOptionSeed[] = [
  {
    name: "Standard shipping",
    label: "Standard",
    description: "Delivered in 3-5 business days.",
    code: "standard",
    price: 4.99,
    lt: { name: "Standartinis pristatymas", label: "Standartinis", description: "Pristatoma per 3–5 darbo dienas." },
  },
  {
    name: "Express shipping",
    label: "Express",
    description: "Delivered in 1-2 business days.",
    code: "express",
    price: 9.99,
    lt: { name: "Skubus pristatymas", label: "Skubus", description: "Pristatoma per 1–2 darbo dienas." },
  },
];

const REGION_NAME_LT = "Europa";

// Lithuanian option titles and values; sizes such as "M" read the same in both languages.
const OPTION_TITLES_LT: Record<string, string> = { Size: "Dydis", Color: "Spalva" };
const OPTION_VALUES_LT: Record<string, string> = { Black: "Juoda", White: "Balta", "One size": "Vienas dydis" };

function optionValueLt(value: string): string {
  return OPTION_VALUES_LT[value] ?? value;
}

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
    fields: [
      "id",
      "default_sales_channel_id",
      "supported_currencies.currency_code",
      "supported_currencies.is_default",
      "supported_locales.locale_code",
    ],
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
  const { data: existingPrices } = await query.graph({ entity: "price", fields: ["id"], pagination: { take: 1 } });
  const hasPrices = existingPrices.length > 0;
  if (!hasEur || !store.default_sales_channel_id || !hasPrices) {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: {
          default_sales_channel_id: salesChannelId,
          supported_currencies: (hasEur
            ? currencies
            : [...currencies, { currency_code: CURRENCY, is_default: currencies.every((currency) => !currency.is_default) }]
          ).map((currency) => (currency.currency_code === CURRENCY && !hasPrices ? { ...currency, is_tax_inclusive: true } : currency)),
        },
      },
    });
    if (!hasEur) {
      created.push("EUR currency");
    }
    if (!hasPrices) {
      created.push("VAT-inclusive EUR prices");
    }
  }

  // Languages: English (the records' own text) and Lithuanian, keeping any others set in the admin.
  const storeLocales = present<{ locale_code: string }>(store.supported_locales).map(({ locale_code }) => locale_code);
  const missingLocales = STORE_LOCALES.filter((locale) => !storeLocales.includes(locale));
  if (missingLocales.length) {
    await updateStoresWorkflow(container).run({
      input: {
        selector: { id: store.id },
        update: { supported_locales: [...storeLocales, ...missingLocales].map((locale_code) => ({ locale_code })) },
      },
    });
    created.push(`languages ${missingLocales.join(", ")}`);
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

  // Lithuanian text and handles for the seeded records, wherever they came from.
  const translationRows: SeedTranslation[] = [];
  const categoryByHandle = new Map(categories.map((category) => [category.handle, category]));
  const productByHandle = new Map(products.map((product) => [product.handle, product]));

  const { data: seededCategories } = await query.graph({
    entity: "product_category",
    fields: ["id", "handle"],
    filters: { handle: categories.map((category) => category.handle) },
  });
  const categoryHandleRows = seededCategories.flatMap((category) => {
    const seed = categoryByHandle.get(category.handle);
    if (!seed) {
      return [];
    }
    translationRows.push({
      reference: "product_category",
      reference_id: category.id,
      translations: { name: seed.lt.name, description: seed.lt.description },
    });
    return [{ entity_type: "product_category" as const, entity_id: category.id, handle: seed.lt.handle }];
  });

  const { data: seededProducts } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "options.id", "options.title", "options.values.id", "options.values.value", "variants.id", "variants.title"],
    filters: { handle: products.map((product) => product.handle) },
  });
  const productHandleRows = seededProducts.flatMap((product) => {
    const seed = productByHandle.get(product.handle);
    if (!seed) {
      return [];
    }
    translationRows.push({
      reference: "product",
      reference_id: product.id,
      translations: { title: seed.lt.title, description: seed.lt.description },
    });
    for (const option of present<{ id: string; title: string; values?: ({ id: string; value: string } | null)[] | null }>(
      product.options
    )) {
      if (OPTION_TITLES_LT[option.title]) {
        translationRows.push({ reference: "product_option", reference_id: option.id, translations: { title: OPTION_TITLES_LT[option.title] } });
      }
      for (const value of present(option.values)) {
        if (OPTION_VALUES_LT[value.value]) {
          translationRows.push({ reference: "product_option_value", reference_id: value.id, translations: { value: optionValueLt(value.value) } });
        }
      }
    }
    // Variant titles are their option values joined by " / " (see variantCombinations).
    for (const variant of present<{ id: string; title: string }>(product.variants)) {
      const title = variant.title.split(" / ").map(optionValueLt).join(" / ");
      if (title !== variant.title) {
        translationRows.push({ reference: "product_variant", reference_id: variant.id, translations: { title } });
      }
    }
    return [{ entity_type: "product" as const, entity_id: product.id, handle: seed.lt.handle }];
  });

  const { data: seededShippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "type.id", "type.code"],
    filters: { name: shippingOptions.map((option) => option.name) },
  });
  for (const option of seededShippingOptions) {
    const seed = shippingOptions.find((item) => item.name === option.name);
    if (!seed) {
      continue;
    }
    translationRows.push({ reference: "shipping_option", reference_id: option.id, translations: { name: seed.lt.name } });
    if (option.type?.id && option.type.code === seed.code) {
      translationRows.push({
        reference: "shipping_option_type",
        reference_id: option.type.id,
        translations: { label: seed.lt.label, description: seed.lt.description },
      });
    }
  }

  const seededRegion = regions.find((region) => region.id === regionId);
  if (!seededRegion || seededRegion.name === REGION_NAME) {
    translationRows.push({ reference: "region", reference_id: regionId, translations: { name: REGION_NAME_LT } });
  }

  const [translationCount, handleCount] = await Promise.all([
    seedTranslations(container, translationRows),
    seedLocalizedHandles(container, [...categoryHandleRows, ...productHandleRows]),
  ]);
  if (translationCount) {
    created.push(`${translationCount} Lithuanian translations`);
  }
  if (handleCount) {
    created.push(`${handleCount} Lithuanian handles`);
  }

  if ((translationCount || handleCount) && (await refreshProductSearchIndex(container))) {
    created.push("refreshed product search index");
  }

  logger.info(created.length ? `Catalog seeded: created ${created.join(", ")}.` : "Catalog seeded: everything already existed, nothing created.");
}
