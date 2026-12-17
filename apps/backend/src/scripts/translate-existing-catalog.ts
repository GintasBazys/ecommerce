import { ExecArgs } from "@medusajs/framework/types";
import { ContainerRegistrationKeys } from "@medusajs/framework/utils";
import {
  refreshProductSearchIndex,
  seedLocalizedHandles,
  seedTranslations,
  type SeedLocalizedHandle,
  type SeedTranslation,
} from "../lib/seed-translations";

// Lithuanian text (lt-LT) and handles for products and shipping options that were created in the admin
// rather than by seed-catalog.ts: the sample trousers, the older "v2" Medusa products, the gift card and
// "Free shipping". Records are matched by product handle and shipping option name, and any that do not
// exist are skipped, so it is safe on any database. Like the seeds it only adds what is missing: a
// translation or handle that already exists (one edited in the admin) is kept.
// Run: docker compose exec medusa pnpm medusa exec ./src/scripts/translate-existing-catalog.ts
// Production image: docker compose exec -T medusa node_modules/.bin/medusa exec ./src/scripts/translate-existing-catalog.js

type ProductText = { handle: string; title: string; description: string; subtitle?: string };

const PRODUCTS_LT: Record<string, ProductText> = {
  "sweatpants-v2": {
    handle: "medusa-sportines-kelnes-v2",
    title: "Medusa sportinės kelnės",
    subtitle: "Daugiau informacijos apie prekę",
    description: "Klasikinės sportinės kelnės iš naujo: su mūsų medvilninėmis sportinėmis kelnėmis kasdieniai drabužiai nebebūna paprasti.",
  },
  "coffee-mug-v2": {
    handle: "medusa-kavos-puodelis-v2",
    title: "Medusa kavos puodelis",
    description: "Geriausias kiekvieno programuotojo draugas.",
  },
  "classic-blue-jeans": {
    handle: "klasikiniai-melyni-dzinsai",
    title: "Klasikiniai mėlyni džinsai",
    description: "Nesenstantys mėlyni džinsai tiesaus kirpimo su tvirtomis siūlėmis.",
  },
  "athletic-joggers": {
    handle: "sportines-treniruociu-kelnes",
    title: "Sportinės treniruočių kelnės",
    description: "Minkštos ir elastingos sportinės kelnės iš drėgmę sugeriančio audinio: tinka treniruotėms ir kasdien.",
  },
  "formal-trousers": {
    handle: "klasikines-kelnes",
    title: "Klasikinės kelnės",
    description: "Elegantiškos siauro kirpimo kelnės iš aukštos kokybės vilnos mišinio: tinka į biurą ir šventėms.",
  },
  "yoga-pants": {
    handle: "jogos-kelnes",
    title: "Jogos kelnės",
    description: "Patogios ir elastingos jogos kelnės aukštu juosmeniu: gerai prilaiko ir netrukdo judėti.",
  },
  "corduroy-pants": {
    handle: "velvetines-kelnes",
    title: "Velvetinės kelnės",
    description: "Klasikinės tiesaus kirpimo velvetinės kelnės: retro stilius ir minkšta medvilnė.",
  },
  "leather-pants": {
    handle: "odines-kelnes",
    title: "Odinės kelnės",
    description: "Stilingos dirbtinės odos kelnės glotniu paviršiumi ir patogiu pamušalu, suteikiančios drąsos bet kuriam deriniui.",
  },
  "cargo-pants": {
    handle: "kargo-kelnes",
    title: "Kargo kelnės",
    description: "Tvirtos kargo kelnės su daug praktiškų kišenių ir laisvu kirpimu: puikiai tinka išvykoms į gamtą.",
  },
  "linen-pants": {
    handle: "linines-kelnes",
    title: "Lininės kelnės",
    description: "Lengvos, orui laidžios lininės kelnės: puikiai tinka vasaros išvykoms ir kelionėms.",
  },
  "summer-shorts": {
    handle: "vasariniai-sortai",
    title: "Vasariniai šortai",
    description: "Lengvi chaki spalvos šortai šiltam orui: laisvas kirpimas ir kelios patogios kišenės.",
  },
  "black-chinos": {
    handle: "juodos-chino-kelnes",
    title: "Juodos chino kelnės",
    description: "Universalios juodos chino kelnės iš orui laidaus medvilninio audinio: tinka kasdien ir pusiau oficialioms progoms.",
  },
  "store-gift-card": {
    handle: "dovanu-kortele",
    title: "Dovanų kortelė",
    description: "Leiskite išsirinkti patiems. Dovanų kortelės siunčiamos el. paštu ir galioja neribotai.",
  },
};

const OPTION_TITLES_LT: Record<string, string> = { Size: "Dydis", Color: "Spalva", Denomination: "Nominalas" };
// Option values and variant titles; sizes (S, M, L, XL) and amounts read the same in both languages.
const VALUES_LT: Record<string, string> = { "One Size": "Vienas dydis", "One size": "Vienas dydis", Black: "Juoda", White: "Balta" };

const SHIPPING_OPTIONS_LT: Record<string, { name: string; type?: { label: string; description: string } }> = {
  "Free shipping": {
    name: "Nemokamas pristatymas",
    type: { label: "Standartinis", description: "Standartinis pristatymo būdas" },
  },
};

type ProductRow = {
  id: string;
  handle: string;
  options?: ({ id: string; title: string; values?: ({ id: string; value: string } | null)[] | null } | null)[] | null;
  variants?: ({ id: string; title?: string | null } | null)[] | null;
};

export default async function translateExistingCatalog({ container }: ExecArgs) {
  const logger = container.resolve(ContainerRegistrationKeys.LOGGER);
  const query = container.resolve(ContainerRegistrationKeys.QUERY);

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "options.id", "options.title", "options.values.id", "options.values.value", "variants.id", "variants.title"],
    filters: { handle: Object.keys(PRODUCTS_LT) },
  });

  const translationRows: SeedTranslation[] = [];
  const handleRows: SeedLocalizedHandle[] = [];

  for (const product of products as ProductRow[]) {
    const text = PRODUCTS_LT[product.handle];
    if (!text) {
      continue;
    }

    translationRows.push({
      reference: "product",
      reference_id: product.id,
      translations: { title: text.title, description: text.description, ...(text.subtitle ? { subtitle: text.subtitle } : {}) },
    });
    handleRows.push({ entity_type: "product", entity_id: product.id, handle: text.handle });

    for (const option of product.options ?? []) {
      if (!option) {
        continue;
      }
      const title = OPTION_TITLES_LT[option.title];
      if (title) {
        translationRows.push({ reference: "product_option", reference_id: option.id, translations: { title } });
      }
      for (const value of option.values ?? []) {
        const translated = value ? VALUES_LT[value.value] : undefined;
        if (value && translated) {
          translationRows.push({ reference: "product_option_value", reference_id: value.id, translations: { value: translated } });
        }
      }
    }

    for (const variant of product.variants ?? []) {
      const title = variant?.title ? VALUES_LT[variant.title] : undefined;
      if (variant && title) {
        translationRows.push({ reference: "product_variant", reference_id: variant.id, translations: { title } });
      }
    }
  }

  const { data: shippingOptions } = await query.graph({
    entity: "shipping_option",
    fields: ["id", "name", "shipping_option_type_id"],
    filters: { name: Object.keys(SHIPPING_OPTIONS_LT) },
  });
  const translatedTypeIds = new Set<string>();
  for (const option of shippingOptions) {
    const text = SHIPPING_OPTIONS_LT[option.name];
    if (!text) {
      continue;
    }
    translationRows.push({ reference: "shipping_option", reference_id: option.id, translations: { name: text.name } });
    if (text.type && option.shipping_option_type_id && !translatedTypeIds.has(option.shipping_option_type_id)) {
      translatedTypeIds.add(option.shipping_option_type_id);
      translationRows.push({
        reference: "shipping_option_type",
        reference_id: option.shipping_option_type_id,
        translations: { label: text.type.label, description: text.type.description },
      });
    }
  }

  const [translationCount, handleCount] = await Promise.all([
    seedTranslations(container, translationRows),
    seedLocalizedHandles(container, handleRows),
  ]);
  const refreshed = (translationCount || handleCount) && (await refreshProductSearchIndex(container));

  logger.info(
    `Existing catalog translated: ${products.length} of ${Object.keys(PRODUCTS_LT).length} products and ` +
      `${shippingOptions.length} shipping options found; ${translationCount} Lithuanian translations and ` +
      `${handleCount} Lithuanian handles added${refreshed ? "; product search index refreshed" : ""}.`
  );
}
