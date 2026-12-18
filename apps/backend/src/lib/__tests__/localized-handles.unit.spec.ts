/// <reference types="jest" />
import { applyLocalizedHandles, HANDLE_PATTERN, localizeStoreHandles, replaceLocalizedHandles } from "../localized-handles";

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

describe("localizeStoreHandles", () => {
  // Runs the middleware for a request in `locale` and sends `body` with `status`; resolves with what was sent.
  function respond(locale: string | undefined, body: unknown, status = 200, lookup = jest.fn().mockResolvedValue([{ entity_id: "prod_1", handle: "medusa-dzemperis" }])) {
    const warn = jest.fn()
    const scope = { resolve: (key: string) => (key === "logger" ? { warn } : { listLocalizedHandles: lookup }) }
    return new Promise<{ sent: unknown; lookup: jest.Mock; warn: jest.Mock }>((resolve) => {
      const res = { statusCode: status, json: (sent: unknown) => { resolve({ sent, lookup, warn }); return res } }
      localizeStoreHandles({ locale, scope } as never, res as never, () => undefined)
      res.json(body)
    })
  }

  const product = () => ({ product: { id: "prod_1", handle: "medusa-sweatshirt" } })

  it("gives a response its handles in the request's language", async () => {
    const { sent } = await respond("lt-LT", product())
    expect(sent).toEqual({ product: { id: "prod_1", handle: "medusa-dzemperis" } })
  })

  it("leaves English, language-less and error responses as they are", async () => {
    for (const [locale, status] of [["en-US", 200], [undefined, 200], ["lt-LT", 404]] as const) {
      const { sent, lookup } = await respond(locale, product(), status)
      expect(sent).toEqual(product())
      expect(lookup).not.toHaveBeenCalled()
    }
  })

  it("sends the original handles if the lookup fails", async () => {
    const { sent, warn } = await respond("lt-LT", product(), 200, jest.fn().mockRejectedValue(new Error("db down")))
    expect(sent).toEqual(product())
    expect(warn).toHaveBeenCalled()
  })
})
