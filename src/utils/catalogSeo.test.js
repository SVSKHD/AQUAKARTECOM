import { describe, expect, it } from "vitest";

import {
  brandName,
  canonicalUrl,
  cleanTitle,
  collectionName,
  collectionSeo,
  jsonLdString,
  metaDescription,
  offerPrice,
  productSeo,
  ratingOf,
  skuOf,
} from "./catalogSeo";

const softeners = { _id: "c1", title: "Softeners" };
const automatic = { _id: "s1", title: "Automatic-Softeners", category: "c1" };
const wallMount = {
  _id: "s2",
  title: "Wall-Mount-Ro-Purifiers",
  category: "c2",
};

const kent25 = {
  _id: "67b238ad6f4c5b8663b202f9",
  title: "Kent Automatic Water Softener 25 | Aquakart",
  slug: "kent-auto-25",
  brand: " Kent",
  price: 80000,
  discountPrice: 64640,
  discountPriceStatus: true,
  stock: "5",
  ratings: 5,
  numberOfReviews: 2,
  photos: [
    { secure_url: "https://img/1.png" },
    { secure_url: "https://img/2.png" },
  ],
  description:
    "<div><p>The KENT Automatic Water Softener 25L is a fully automatic, microprocessor-controlled system designed to convert hard water into soft water for your entire household. By removing excess calcium and magnesium ions, it prevents scaling.</p></div>",
  category: softeners,
};

describe("names", () => {
  it("drops the site name from either end of a title", () => {
    expect(cleanTitle("Kent Softener 25 | Aquakart")).toBe("Kent Softener 25");
    expect(cleanTitle("Aquakart | Softeners")).toBe("Softeners");
    expect(cleanTitle("  Plain  ")).toBe("Plain");
  });

  it("shows collection titles as words with RO as an acronym", () => {
    expect(collectionName("Wall-Mount-Ro-Purifiers")).toBe(
      "Wall Mount RO Purifiers",
    );
  });

  it("spells a brand one way", () => {
    expect(brandName(" Kent")).toBe("Kent");
    expect(brandName("kent")).toBe("Kent");
    expect(brandName("Kent ")).toBe("Kent");
    expect(brandName("AO Smith")).toBe("AO Smith");
    expect(brandName("")).toBe("");
  });
});

describe("metaDescription", () => {
  it("keeps short text whole", () => {
    expect(metaDescription("<p>Soft water for the whole house.</p>")).toBe(
      "Soft water for the whole house.",
    );
  });

  it("cuts long text on a word, with an ellipsis", () => {
    const out = metaDescription(kent25.description);
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/\s…$/);
    const lastWord = out.slice(0, -1).split(" ").pop();
    expect(kent25.description).toContain(`${lastWord} `);
  });
});

describe("canonicalUrl", () => {
  it("never keeps a query string or hash", () => {
    expect(canonicalUrl("/category/Softeners?utm_source=test#top")).toBe(
      "https://aquakart.co.in/category/Softeners",
    );
  });
});

describe("product values", () => {
  it("uses the discount price only when it is on and lower", () => {
    expect(offerPrice(kent25)).toBe(64640);
    expect(offerPrice({ ...kent25, discountPriceStatus: false })).toBe(80000);
    expect(
      offerPrice({ price: 100, discountPrice: 120, discountPriceStatus: true }),
    ).toBe(100);
  });

  it("uses one SKU: sku, then code, then id", () => {
    expect(skuOf({ _id: "x", code: "K25", sku: "SKU-1" })).toBe("SKU-1");
    expect(skuOf({ _id: "x", code: "K25" })).toBe("K25");
    expect(skuOf({ _id: "x" })).toBe("x");
  });

  it("returns no rating when nobody has rated", () => {
    expect(ratingOf({ ratings: 0, numberOfReviews: 0 })).toBeNull();
    expect(ratingOf(kent25)).toEqual({ value: 5, count: 2 });
    expect(ratingOf({}, { average: 4.25, count: 4 })).toEqual({
      value: 4.3,
      count: 4,
    });
  });
});

describe("productSeo", () => {
  const seo = productSeo(kent25);
  const [product, breadcrumb] = seo.jsonLd;

  it("builds a brand-last title and a slug canonical", () => {
    expect(seo.title).toBe("Kent Automatic Water Softener 25 | Aquakart");
    expect(seo.url).toBe("https://aquakart.co.in/product/kent-auto-25");
  });

  it("emits Product with an https Offer and AggregateRating", () => {
    expect(product["@type"]).toBe("Product");
    expect(product.brand).toEqual({ "@type": "Brand", name: "Kent" });
    expect(product.offers).toMatchObject({
      price: 64640,
      priceCurrency: "INR",
      availability: "https://schema.org/InStock",
    });
    expect(product.aggregateRating).toMatchObject({
      ratingValue: 5,
      reviewCount: 2,
    });
    expect(product.sku).toBe(kent25._id);
  });

  it("emits no AggregateRating without ratings", () => {
    const [p] = productSeo({
      ...kent25,
      ratings: 0,
      numberOfReviews: 0,
    }).jsonLd;
    expect(p.aggregateRating).toBeUndefined();
  });

  it("builds a breadcrumb through the category", () => {
    expect(breadcrumb.itemListElement.map((i) => i.name)).toEqual([
      "Home",
      "Softeners",
      "Kent Automatic Water Softener 25",
    ]);
    expect(breadcrumb.itemListElement[1].item).toBe(
      "https://aquakart.co.in/category/Softeners",
    );
  });

  it("adds a subcategory only when it sits under the category", () => {
    const under = productSeo(kent25, {
      collections: { subCategories: [automatic] },
    }).trail.map((t) => t.name);
    expect(under).toEqual([
      "Home",
      "Softeners",
      "Automatic Softeners",
      "Kent Automatic Water Softener 25",
    ]);
    const elsewhere = productSeo(kent25, {
      collections: { subCategories: [wallMount] },
    }).trail.map((t) => t.name);
    expect(elsewhere).not.toContain("Wall Mount RO Purifiers");
  });
});

describe("collectionSeo", () => {
  it("builds a category page with an item list", () => {
    const seo = collectionSeo({
      type: "category",
      collection: { ...softeners, description: "Soft water. ".repeat(40) },
      products: [kent25, { _id: "p2", title: "Other | Aquakart" }],
    });
    expect(seo.title).toBe("Softeners | Aquakart");
    expect(seo.description.length).toBeLessThanOrEqual(160);
    const [page] = seo.jsonLd;
    expect(page["@type"]).toBe("CollectionPage");
    expect(page.mainEntity.itemListElement.map((i) => i.url)).toEqual([
      "https://aquakart.co.in/product/kent-auto-25",
      "https://aquakart.co.in/product/p2",
    ]);
  });

  it("puts the parent category in a subcategory trail", () => {
    const seo = collectionSeo({
      type: "subcategory",
      collection: automatic,
      parent: softeners,
    });
    expect(seo.trail.map((t) => t.name)).toEqual([
      "Home",
      "Softeners",
      "Automatic Softeners",
    ]);
    expect(seo.url).toBe(
      "https://aquakart.co.in/subcategory/Automatic-Softeners",
    );
  });

  it("prefers the CRM's SEO title and description when set", () => {
    const seo = collectionSeo({
      type: "category",
      collection: {
        ...softeners,
        seoTitle: "Water softeners for homes",
        metaDescription: "Choose a softener by family size.",
      },
    });
    expect(seo.title).toBe("Water softeners for homes | Aquakart");
    expect(seo.description).toBe("Choose a softener by family size.");
  });
});

describe("jsonLdString", () => {
  it("escapes < so the script cannot be closed early", () => {
    const out = jsonLdString([{ name: "</script><b>" }]);
    expect(out).not.toContain("</script>");
    expect(JSON.parse(out)["@graph"][0].name).toBe("</script><b>");
  });
});
