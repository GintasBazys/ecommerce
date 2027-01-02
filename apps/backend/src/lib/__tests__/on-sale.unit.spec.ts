import { getSaleSummary, normalizeOnSaleSort, sortSaleProducts } from "../on-sale";

const price = (calculated: number | null, original: number | null, priceListType: string | null = "sale") => ({
  calculated_price: {
    calculated_amount: calculated,
    original_amount: original,
    calculated_price: { price_list_type: priceListType },
  },
});

describe("getSaleSummary", () => {
  it("returns the largest discount and the cheapest price across variants", () => {
    expect(getSaleSummary([price(80, 100), price(30, 60), price(120, 120)])).toEqual({
      discount_percent: 50,
      lowest_price: 30,
    });
  });

  it("ignores zero prices and rounds the discount down", () => {
    expect(getSaleSummary([price(0, 50), price(0.4, 100), price(10, 20)])).toEqual({
      discount_percent: 99,
      lowest_price: 0.4,
    });
    expect(getSaleSummary([price(0, 50)])).toBeNull();
  });

  it("does not lose a percent to floating point", () => {
    expect(getSaleSummary([price(9.8, 10)])?.discount_percent).toBe(2);
    expect(getSaleSummary([price(9.9, 10)])?.discount_percent).toBe(1);
    expect(getSaleSummary([price(9.91, 10)])).toBeNull();
  });

  it("only counts prices from a sale price list", () => {
    expect(getSaleSummary([price(50, 100, "override"), price(90, 100)])).toEqual({
      discount_percent: 10,
      lowest_price: 50,
    });
    expect(getSaleSummary([price(50, 100, "override")])).toBeNull();
  });

  it("returns null when no variant is discounted", () => {
    expect(getSaleSummary([price(100, 100), price(null, 50)])).toBeNull();
    expect(getSaleSummary(undefined)).toBeNull();
  });
});

describe("sortSaleProducts", () => {
  const products = [
    { id: "newest", discount_percent: 10, lowest_price: 50 },
    { id: "middle", discount_percent: 40, lowest_price: 20 },
    { id: "oldest", discount_percent: 40, lowest_price: 90 },
  ];

  it("keeps the newest-first input order by default", () => {
    expect(sortSaleProducts(products, "newest").map((p) => p.id)).toEqual(["newest", "middle", "oldest"]);
  });

  it("sorts by discount, breaking ties by recency", () => {
    expect(sortSaleProducts(products, "discount").map((p) => p.id)).toEqual(["middle", "oldest", "newest"]);
  });

  it("sorts by lowest price in either direction", () => {
    expect(sortSaleProducts(products, "price_asc").map((p) => p.id)).toEqual(["middle", "newest", "oldest"]);
    expect(sortSaleProducts(products, "price_desc").map((p) => p.id)).toEqual(["oldest", "newest", "middle"]);
  });
});

describe("normalizeOnSaleSort", () => {
  it("accepts known sorts and falls back to newest", () => {
    expect(normalizeOnSaleSort("discount")).toBe("discount");
    expect(normalizeOnSaleSort("nope")).toBe("newest");
    expect(normalizeOnSaleSort(undefined)).toBe("newest");
  });
});
