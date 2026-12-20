import { describe, expect, it } from "vitest";
import {
  displayBrand,
  displayTitle,
  plainText,
  prettyLabel,
  pricing,
  relativeDay,
  stockOf,
} from "./catalog";

describe("showroom catalogue helpers", () => {
  it("cleans titles and brands from live data", () => {
    expect(displayTitle({ title: "Kent Sandfilter | Aquakart" })).toBe(
      "Kent Sandfilter",
    );
    expect(displayTitle({ title: "kent Excell Plus" })).toBe(
      "Kent Excell Plus",
    );
    expect(displayBrand({ brand: " Kent" })).toBe("Kent");
    expect(displayBrand({ brand: "kent " })).toBe("Kent");
    expect(displayBrand({})).toBe("Aquakart");
  });

  it("prices exactly as the current shop does", () => {
    expect(
      pricing({
        price: 18000,
        discountPrice: 14500,
        discountPriceStatus: true,
      }),
    ).toEqual({ price: 14500, mrp: 18000, saving: 3500, percent: 19 });
    // Discount switched off: full price, no saving shown.
    expect(
      pricing({
        price: 18000,
        discountPrice: 14500,
        discountPriceStatus: false,
      }),
    ).toEqual({ price: 18000, mrp: 0, saving: 0, percent: 0 });
  });

  it("reads stock", () => {
    expect(stockOf({ stock: 0 })).toEqual({ inStock: false, count: 0 });
    expect(stockOf({ stock: 3 })).toEqual({ inStock: true, count: 3 });
    expect(stockOf({})).toEqual({ inStock: true, count: null });
  });

  it("strips real and HTML-escaped markup from descriptions", () => {
    expect(plainText("<p>Soft <b>water</b></p>")).toBe("Soft water");
    expect(
      plainText("&lt;h2&gt;KENT&lt;/h2&gt;&lt;p&gt;Softener&lt;/p&gt;"),
    ).toBe("KENT Softener");
    expect(plainText("one two three four", 9)).toBe("one two…");
  });

  it("labels subcategories and days for people", () => {
    expect(prettyLabel("Manual-Softeners")).toBe("Manual softeners");
    expect(prettyLabel("Ro-Purifiers")).toBe("RO purifiers");
    const now = Date.parse("2026-12-20T10:00:00Z");
    expect(relativeDay("2026-12-20T01:00:00Z", now)).toBe("today");
    expect(relativeDay("2026-12-19T01:00:00Z", now)).toBe("yesterday");
    expect(relativeDay("2026-12-15T01:00:00Z", now)).toBe("5 days ago");
    expect(relativeDay("2026-12-01T01:00:00Z", now)).toBe("2 weeks ago");
    expect(relativeDay("2026-12-01T01:00:00Z", null)).toBe("");
  });
});
