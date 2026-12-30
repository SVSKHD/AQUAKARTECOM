import { describe, expect, it } from "vitest";
import {
  alternativesOf,
  collectionName,
  compareRowsFor,
  filterProducts,
  firstSentences,
  guidesFor,
  ladderOf,
  productView,
} from "./catalog";

// Shapes copied from the live API (Kent automatic softeners, 15 Dec 2026).
const softener = (over = {}) => ({
  _id: "67b238ad6f4c5b8663b202f9",
  title: "Kent Automatic Water Softener 25 | Aquakart",
  slug: "kent-auto-25",
  brand: " Kent",
  price: 80000,
  discountPrice: 64640,
  discountPriceStatus: true,
  stock: 5,
  ratings: 5,
  numberOfReviews: 2,
  category: { _id: "cat-soft", title: "Softeners" },
  subCategory: "sub-auto",
  photos: [
    { secure_url: "https://res.cloudinary.com/x/image/upload/v1/a.png" },
  ],
  description:
    "<div><p>The KENT Automatic Water Softener 25L is fully automatic.</p><ul>" +
    "<li><h4>Resin Volume</h4><p>25 L</p></li>" +
    "<li><h4>Flow Rate</h4><p>Up to 3000 L/hr</p></li>" +
    "<li><h4>Dimensions (mm)</h4><p>330 (L) x 570 (W) x 1120 (H)</p></li>" +
    "</ul></div>",
  reviews: [
    {
      _id: "r1",
      name: "Anonymous",
      rating: 5,
      comment: "Good",
      createdAt: "2026-11-01",
    },
  ],
  ...over,
});

describe("productView", () => {
  it("cleans the name and brand and reads price, stock and specs", () => {
    const view = productView(softener());
    expect(view.name).toBe("Kent Automatic Water Softener 25");
    expect(view.brand).toBe("Kent");
    expect(view.href).toBe("/v3/product/kent-auto-25");
    expect(view).toMatchObject({ price: 64640, mrp: 80000, offPercent: 19 });
    expect(view.inStock).toBe(true);
    expect(view.kind).toBe("softener");
    expect(view.specs).toMatchObject({
      resin: "25 L",
      resinLitres: 25,
      flowLph: 3000,
      flowIsMax: true,
    });
    expect(view.reading).toBe("25 L resin · up to 3,000 L/h");
    expect(view.specs.flowReading).toBe("up to 3,000 L/h");
    expect(view.specs.flowReading).toBe("up to 3,000 L/h");
    expect(view.rating).toBe(5);
    expect(view.reviewCount).toBe(2);
  });

  it("states nothing it does not have", () => {
    const view = productView({
      _id: "x",
      title: "Pump",
      price: 9000,
      stock: "0",
    });
    expect(view.reading).toBe("");
    expect(view.mrp).toBeNull();
    expect(view.inStock).toBe(false);
    expect(view.rating).toBeNull();
    expect(view.image).toBe("");
  });

  it("shows the price checkout charges, with no strike-through unless it is lower", () => {
    const view = productView(softener({ discountPrice: 90000 }));
    expect(view).toMatchObject({ price: 90000, mrp: null, offPercent: 0 });
  });
});

describe("collections", () => {
  it("names collections as words with RO kept", () => {
    expect(collectionName("Wall-Mount-Ro-Purifiers")).toBe(
      "Wall Mount RO Purifiers",
    );
    expect(collectionName("Softeners")).toBe("Softeners");
  });

  it("orders the ladder by resin volume and skips products without one", () => {
    const views = [
      productView(
        softener({
          _id: "a",
          description: "<ul><li><h4>Resin Volume</h4><p>100 L</p></li></ul>",
        }),
      ),
      productView(softener({ _id: "b" })),
      productView({ _id: "c", title: "Bathroom softener" }),
    ];
    expect(ladderOf(views).map((v) => v.id)).toEqual(["b", "a"]);
  });

  it("prefers same-subcategory alternatives and only keeps filled rows", () => {
    const self = productView(softener());
    const sibling = productView(softener({ _id: "s" }));
    const other = productView(
      softener({ _id: "o", subCategory: "sub-manual" }),
    );
    expect(
      alternativesOf(self, [self, sibling, other]).map((v) => v.id),
    ).toEqual(["s"]);
    expect(compareRowsFor([self, sibling]).map((r) => r.key)).toEqual([
      "price",
      "resin",
      "flow",
      "dimensions",
    ]);
  });

  it("filters and sorts products", () => {
    const cheap = productView(softener({ _id: "c1", discountPrice: 30000 }));
    const dear = productView(softener({ _id: "c2" }));
    expect(
      filterProducts([dear, cheap], { sort: "price-asc" }).map((v) => v.id),
    ).toEqual(["c1", "c2"]);
    expect(filterProducts([dear, cheap], { query: "nothing" })).toEqual([]);
  });

  it("splits a description into a lead and the rest", () => {
    expect(firstSentences("One. Two. Three.", 2)).toEqual({
      lead: "One. Two.",
      rest: "Three.",
    });
  });
});

describe("guidesFor", () => {
  const posts = [
    {
      _id: "1",
      status: "published",
      category: { _id: "cat-soft" },
      createdAt: "2026-12-01",
    },
    { _id: "2", status: "published", product: "p1", createdAt: "2026-01-01" },
    { _id: "3", status: "draft", product: "p1" },
    { _id: "4", status: "published", subCategory: { _id: "sub-auto" } },
    { _id: "5", status: "published", category: { _id: "cat-ro" } },
  ];
  it("ranks product, then subcategory, then category, and drops drafts", () => {
    expect(
      guidesFor(posts, {
        productId: "p1",
        subCategoryId: "sub-auto",
        categoryId: "cat-soft",
      }).map((p) => p._id),
    ).toEqual(["2", "4", "1"]);
  });

  it("puts the blog linked on the product first", () => {
    expect(
      guidesFor(posts, { blogId: "5", productId: "p1" }).map((p) => p._id),
    ).toEqual(["5", "2"]);
  });
});
