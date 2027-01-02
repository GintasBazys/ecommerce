const ON_SALE_SORTS = ["newest", "discount", "price_asc", "price_desc"] as const;

export type OnSaleSort = (typeof ON_SALE_SORTS)[number];

export function normalizeOnSaleSort(value: unknown): OnSaleSort {
  return ON_SALE_SORTS.includes(value as OnSaleSort) ? (value as OnSaleSort) : "newest";
}

type PricedVariant = {
  calculated_price?: {
    calculated_amount?: number | string | null;
    original_amount?: number | string | null;
    calculated_price?: { price_list_type?: string | null } | null;
  } | null;
};

export type SaleSummary = {
  // Largest saving across the product's variants, as a whole percentage.
  discount_percent: number;
  // Cheapest calculated price across the product's variants.
  lowest_price: number;
};

// Missing prices stay missing; Number(null) would otherwise read as a price of 0.
function toAmount(value: number | string | null | undefined): number {
  return value === null || value === undefined || value === "" ? Number.NaN : Number(value);
}

// The saving in whole percent, rounded down so "up to X% off" never overstates it. The tolerance makes up for floating
// point: 10.00 to 9.80 works out as 1.9999999999999928. The storefront's discountPercent rounds the same way.
function wholePercentOff(original: number, calculated: number): number {
  return Math.floor(((original - calculated) / original) * 100 + 1e-6);
}

// A product is on sale when at least one variant is priced from a "sale" price list below its original price.
// This matches the storefront's isSalePrice, so the listing, its badges and "up to X% off" agree.
export function getSaleSummary(variants: PricedVariant[] | null | undefined): SaleSummary | null {
  let discountPercent = 0;
  let lowestPrice = Number.POSITIVE_INFINITY;

  for (const variant of variants ?? []) {
    const calculated = toAmount(variant?.calculated_price?.calculated_amount);
    const original = toAmount(variant?.calculated_price?.original_amount);

    // A zero or negative price is a pricing gap, not a 100% discount.
    if (!Number.isFinite(calculated) || calculated <= 0) {
      continue;
    }

    lowestPrice = Math.min(lowestPrice, calculated);

    const isSalePriceList = variant?.calculated_price?.calculated_price?.price_list_type === "sale";

    if (isSalePriceList && Number.isFinite(original) && original > calculated && original > 0) {
      discountPercent = Math.max(discountPercent, wholePercentOff(original, calculated));
    }
  }

  return discountPercent > 0 ? { discount_percent: discountPercent, lowest_price: lowestPrice } : null;
}

// Orders sale products for the listing. Input is newest first; every sort keeps that as the tie-breaker.
export function sortSaleProducts<T extends SaleSummary>(products: T[], sort: OnSaleSort): T[] {
  const ranked = products.map((product, index) => ({ product, index }));
  const byIndex = (a: { index: number }, b: { index: number }) => a.index - b.index;

  switch (sort) {
    case "discount":
      ranked.sort((a, b) => b.product.discount_percent - a.product.discount_percent || byIndex(a, b));
      break;
    case "price_asc":
      ranked.sort((a, b) => a.product.lowest_price - b.product.lowest_price || byIndex(a, b));
      break;
    case "price_desc":
      ranked.sort((a, b) => b.product.lowest_price - a.product.lowest_price || byIndex(a, b));
      break;
    default:
      break;
  }

  return ranked.map(({ product }) => product);
}
