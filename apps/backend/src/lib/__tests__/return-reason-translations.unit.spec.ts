/// <reference types="jest" />
import { translateStoreReturnReasons } from "../return-reason-translations";

const applyTranslations = jest.fn();

jest.mock("@medusajs/framework/utils", () => ({
  ...jest.requireActual("@medusajs/framework/utils"),
  applyTranslations: (input: unknown) => applyTranslations(input),
}));

type Sent = { body?: unknown };

function run(locale: string | undefined, body: unknown, statusCode = 200) {
  const sent: Sent = {};
  const res = { statusCode, json: (value: unknown) => ((sent.body = value), res) };
  const req = { locale, scope: { resolve: () => ({ warn: jest.fn() }) } };
  const next = jest.fn();

  translateStoreReturnReasons(req as never, res as never, next);
  res.json(body);
  return { sent, next };
}

describe("translateStoreReturnReasons", () => {
  beforeEach(() => applyTranslations.mockReset());

  it("translates the reasons for the request's locale before sending", async () => {
    applyTranslations.mockImplementation(async ({ objects }: { objects: { label: string }[] }) => {
      objects[0]!.label = "Kita";
    });
    const body = { return_reasons: [{ id: "rr_1", label: "Other" }] };

    const { sent, next } = run("lt-LT", body);
    await new Promise(process.nextTick);

    expect(next).toHaveBeenCalled();
    expect(applyTranslations).toHaveBeenCalledWith(expect.objectContaining({ localeCode: "lt-LT" }));
    expect(sent.body).toEqual({ return_reasons: [{ id: "rr_1", label: "Kita" }] });
  });

  it("sends the original reasons when translating fails", async () => {
    applyTranslations.mockRejectedValue(new Error("down"));
    const body = { return_reasons: [{ id: "rr_1", label: "Other" }] };

    const { sent } = run("lt-LT", body);
    await new Promise(process.nextTick);

    expect(sent.body).toBe(body);
  });

  it("leaves errors and requests without a locale alone", () => {
    expect(run(undefined, { return_reasons: [{ id: "rr_1" }] }).sent.body).toBeDefined();
    expect(run("lt-LT", { message: "nope" }, 400).sent.body).toEqual({ message: "nope" });
    expect(applyTranslations).not.toHaveBeenCalled();
  });
});
