import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/storefront", () => ({ getProductPage: vi.fn() }));
vi.mock("@/services/products", () => ({
  default: {
    GetProductReviews: vi.fn(),
    ProductsByQuery: vi.fn(),
    ProductById: vi.fn(),
  },
}));

const { getProductPage } = await import("@/services/storefront");
const { default: Products } = await import("@/services/products");
const { guideCards, loadProductRoute, publicReviews } =
  await import("./server");

const notFound = Object.assign(new Error("Not found"), {
  response: { status: 404 },
});
const outage = Object.assign(new Error("Server error"), {
  response: { status: 500 },
});

const page = {
  product: { _id: "p1", slug: "kent-auto-25", title: "Kent 25" },
  collections: {
    categories: [{ _id: "c1", title: "Softeners" }],
    subCategories: [],
  },
  related: [{ _id: "p2" }],
  complementary: [],
  guides: [{ _id: "b1", slug: "guide", title: "Guide", readingMinutes: 7 }],
  reviews: { average: 5, count: 2 },
};

describe("loadProductRoute", () => {
  beforeEach(() => vi.resetAllMocks());

  it("builds the V3 page from the storefront endpoint and the review list", async () => {
    getProductPage.mockResolvedValueOnce(page);
    Products.GetProductReviews.mockResolvedValueOnce({
      data: {
        data: {
          reviews: [
            {
              _id: "r1",
              user: "u1",
              name: "Ravi",
              rating: 5,
              comment: "Soft water",
              createdAt: "2026-11-01",
              email: "not-sent@example.com",
            },
          ],
        },
      },
    });
    const route = await loadProductRoute("kent-auto-25");
    expect(route.layout).toBe("v3");
    expect(route.props.product.slug).toBe("kent-auto-25");
    expect(route.props.reviewSummary).toEqual({ average: 5, count: 2 });
    expect(route.props.reviews).toEqual([
      {
        _id: "r1",
        user: "u1",
        name: "Ravi",
        rating: 5,
        comment: "Soft water",
        createdAt: "2026-11-01",
      },
    ]);
    expect(route.props.guides[0]).toMatchObject({
      _id: "b1",
      readingMinutes: 7,
    });
    expect(Products.ProductsByQuery).not.toHaveBeenCalled();
  });

  it("still renders when the review list fails", async () => {
    getProductPage.mockResolvedValueOnce(page);
    Products.GetProductReviews.mockRejectedValueOnce(outage);
    const route = await loadProductRoute("kent-auto-25");
    expect(route.layout).toBe("v3");
    expect(route.props.reviews).toEqual([]);
  });

  it("returns null for an unknown product", async () => {
    getProductPage.mockRejectedValueOnce(notFound);
    await expect(loadProductRoute("nope")).resolves.toBeNull();
    expect(Products.ProductsByQuery).not.toHaveBeenCalled();
  });

  it("falls back to the previous page when the storefront endpoint fails", async () => {
    getProductPage.mockRejectedValueOnce(outage);
    Products.ProductsByQuery.mockResolvedValueOnce({
      data: { data: { _id: "p1", slug: "kent-auto-25" }, related: [] },
    });
    const route = await loadProductRoute("kent-auto-25");
    expect(route).toEqual({
      layout: "legacy",
      props: { product: { _id: "p1", slug: "kent-auto-25" }, related: [] },
    });
  });

  it("throws when both endpoints fail", async () => {
    getProductPage.mockRejectedValueOnce(outage);
    Products.ProductsByQuery.mockRejectedValueOnce(outage);
    await expect(loadProductRoute("kent-auto-25")).rejects.toBe(outage);
  });
});

describe("helpers", () => {
  it("drops unrated reviews", () => {
    expect(
      publicReviews({ data: { data: [{ _id: "a", rating: 0 }] } }),
    ).toEqual([]);
  });

  it("keeps a guide card's own reading time when the endpoint sends none", () => {
    const [card] = guideCards([{ _id: "b", title: "T" }]);
    expect(card.readingMinutes).toBe(2);
  });
});
