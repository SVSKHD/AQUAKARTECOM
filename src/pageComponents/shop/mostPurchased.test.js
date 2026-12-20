import { describe, expect, it } from "vitest";
import {
  formatInvoiceDate,
  latestInvoiceRows,
  mostPurchasedRows,
} from "./mostPurchased";

const products = [
  { _id: "a", slug: "softener-a", title: "Softener A | Aquakart", price: 9000 },
  {
    _id: "b",
    slug: "filter-b",
    title: "Filter B",
    price: 5000,
    discountPrice: 4500,
    discountPriceStatus: true,
  },
  { _id: "c", slug: "pump-c", title: "Pump C", price: 3000 },
];

const feed = {
  days: 90,
  trending: [
    {
      productId: "c",
      orders: 1,
      units: 1,
      lastPurchasedAt: "2026-12-01T00:00:00Z",
    },
    { productName: "Plumbing-services", productId: null, orders: 9, units: 9 },
    {
      productId: "b",
      orders: 3,
      units: 5,
      lastPurchasedAt: "2026-12-09T00:00:00Z",
    },
    {
      productSlug: "softener-a",
      orders: 3,
      units: 5,
      lastPurchasedAt: "2026-12-16T00:00:00Z",
    },
  ],
  recent: [
    {
      productId: "b",
      productName: "Filter B",
      quantity: 2,
      area: "Kondapur",
      purchasedAt: "2026-12-09T00:00:00Z",
    },
    {
      productId: "a",
      productName: "Softener A",
      quantity: 1,
      purchasedAt: "2026-12-16T00:00:00Z",
    },
    {
      productId: "a",
      productName: "Softener A",
      quantity: 1,
      purchasedAt: "2026-12-16T00:00:00Z",
    },
  ],
};

describe("most purchased", () => {
  it("ranks catalogue products and services by orders, units, then latest invoice", () => {
    const rows = mostPurchasedRows(feed, products);
    expect(rows.map((r) => [r.rank, r.key])).toEqual([
      [1, "feed:Plumbing-services"],
      [2, "a"],
      [3, "b"],
      [4, "c"],
    ]);
    // A service: ranked by its feed name, with no link, photo or price.
    expect(rows[0]).toMatchObject({
      title: "Plumbing-services",
      href: null,
      photo: null,
      price: null,
      orders: 9,
      share: 1,
    });
    expect(rows[1]).toMatchObject({
      title: "Softener A",
      href: "/product/softener-a",
      price: 9000,
      orders: 3,
      units: 5,
      share: 3 / 9,
      lastPurchasedAt: "2026-12-16T00:00:00Z",
    });
    expect(rows[2].price).toBe(4500);
    expect(rows[3].share).toBeCloseTo(1 / 9);
  });

  it("ranks feed names alone when nothing is in the catalogue, and respects the limit", () => {
    expect(mostPurchasedRows(feed, products, 2)).toHaveLength(2);
    // Without the catalogue, only items the feed names can be shown.
    expect(mostPurchasedRows(feed, []).map((r) => [r.title, r.href])).toEqual([
      ["Plumbing-services", null],
    ]);
    expect(
      mostPurchasedRows({ trending: [{ productName: "", orders: 4 }] }, []),
    ).toEqual([]);
    expect(mostPurchasedRows(null, products)).toEqual([]);
  });

  it("lists the newest invoices first, once per product and day", () => {
    const rows = latestInvoiceRows(feed, products);
    expect(rows.map((r) => [r.title, r.date, r.quantity, r.area])).toEqual([
      ["Softener A", "16 Dec 2026", 1, null],
      ["Filter B", "9 Dec 2026", 2, "Kondapur"],
    ]);
  });

  it("formats invoice dates and ignores bad ones", () => {
    expect(formatInvoiceDate("2026-12-16T00:00:00Z")).toBe("16 Dec 2026");
    expect(formatInvoiceDate("nope")).toBe("");
    expect(formatInvoiceDate(null)).toBe("");
  });
});
