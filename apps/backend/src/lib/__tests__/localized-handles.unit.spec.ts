/// <reference types="jest" />
import { applyLocalizedHandles, HANDLE_PATTERN, replaceLocalizedHandles } from "../localized-handles";

describe("localized handles", () => {
  it("swaps handles, slugs and line item product handles found anywhere in a response", () => {
    const category = { id: "pcat_1", handle: "sweatshirts" };
    const body = {
      products: [
        { id: "prod_1", handle: "medusa-sweatshirt", categories: [category] },
        { id: "prod_2", handle: "medusa-mug" },
      ],
      post: { id: "bp_1", slug: "how-to-wash-sweatshirts", metadata: { id: "prod_1", handle: "kept" } },
      cart: { items: [{ id: "item_1", product_id: "prod_1", product_handle: "medusa-sweatshirt" }] },
    };

    replaceLocalizedHandles(
      body,
      new Map([
        ["prod_1", "medusa-dzemperis"],
        ["pcat_1", "dzemperiai"],
        ["bp_1", "kaip-skalbti-dzemperius"],
      ])
    );

    expect(body.products[0]?.handle).toBe("medusa-dzemperis");
    expect(category.handle).toBe("dzemperiai");
    expect(body.products[1]?.handle).toBe("medusa-mug");
    expect(body.post.slug).toBe("kaip-skalbti-dzemperius");
    expect(body.post.metadata.handle).toBe("kept");
    expect(body.cart.items[0]?.product_handle).toBe("medusa-dzemperis");
  });

  it("looks up only the ids in the response, in the request's locale, and skips the base locale", async () => {
    const listLocalizedHandles = jest.fn().mockResolvedValue([{ entity_id: "prod_1", handle: "medusa-dzemperis" }]);
    const container = { resolve: () => ({ listLocalizedHandles }) } as never;
    const body = { products: [{ id: "prod_1", handle: "medusa-sweatshirt" }] };

    await applyLocalizedHandles({ localeCode: "en-US", body, container });
    expect(listLocalizedHandles).not.toHaveBeenCalled();

    await applyLocalizedHandles({ localeCode: "lt-LT", body, container });
    expect(listLocalizedHandles).toHaveBeenCalledWith(
      { entity_id: ["prod_1"], locale_code: "lt-LT" },
      { select: ["entity_id", "handle"] }
    );
    expect(body.products[0]?.handle).toBe("medusa-dzemperis");
  });

  it("accepts lowercase hyphenated handles only", () => {
    expect(HANDLE_PATTERN.test("medusa-dzemperis")).toBe(true);
    expect(HANDLE_PATTERN.test("Medusa")).toBe(false);
    expect(HANDLE_PATTERN.test("džemperis")).toBe(false);
    expect(HANDLE_PATTERN.test("a--b")).toBe(false);
  });
});
