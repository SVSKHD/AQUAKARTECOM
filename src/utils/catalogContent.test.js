import { describe, expect, it } from "vitest";
import {
  blogScore,
  blogSummary,
  blogsByTopic,
  buildFaqs,
  categoryKind,
  compareRows,
  computePicks,
  guidanceOf,
  modelOf,
  parseDescription,
  relatedBlogs,
  specFacets,
  specHighlights,
} from "./catalogContent";
import {
  buildCollectionContent,
  buildProductContent,
  cardProduct,
} from "./catalogPage";

// Shapes copied from live catalogue records.
const SOFTENER_HTML = `<div class="bg-gray-100 p-6">
  <p class="text-gray-600">Hard water, rich in minerals like calcium and magnesium, leads to scaling.</p>
  <ul class="mt-4 space-y-4">
    <li><h4 class="text-lg">Product Name</h4><p class="text-gray-700">KENT Bathroom Water Softener</p></li>
    <li><h4 class="text-lg">Resin Volume</h4><p class="text-gray-700">5.5 L</p></li>
    <li><h4 class="text-lg">Water Softened Before Regeneration</h4><p>1200 L (Water TDS 500 ppm)</p></li>
    <li><h4 class="text-lg">Dimensions(mm)</h4><p>380 (L) x 220 (W) x 890 (H)</p></li>
    <li><h4 class="text-lg">Product Code</h4><p>111064</p></li>
    <li><h4 class="text-lg">Ideal place for installation</h4><p>For flats &amp; individual bathrooms</p></li>
  </ul>
  <p class="text-gray-600 mt-4">Maintenance of this system requires periodic regeneration using rock salt. A technician explains it during installation.</p>
</div>`;

const FILTER_HTML = `<div><p>Sediment makes water cloudy.</p><ul>
  <li><h4>Mounting</h4><p>Floor Standing</p></li>
  <li><h4>Maximum Flow Rate</h4><p>3000 L/hr</p></li>
  <li><h4>Dimensions (mm)</h4><p>232 (L) x 232 (W) x 1005 (H)</p></li></ul>
  <div class="mt-4 p-4"><p class="text-sm"><strong>Important:</strong> Standard installation is complimentary. Standard plumbing charges are approximately ₹1200.</p></div></div>`;

const ESCAPED_HTML =
  "<div>&lt;h2&gt;KENT Washing Machine Water Softener&lt;/h2&gt;</div><div><br></div><div>&lt;p&gt;</div><div>A compact hard-water treatment for washing machines.</div><div>&lt;/p&gt;</div><div>&lt;h3&gt;Key Benefits&lt;/h3&gt;</div><div>&lt;ul&gt;</div><div>&nbsp; &lt;li&gt;Improves detergent lather&lt;/li&gt;</div><div>&lt;/ul&gt;</div>";

describe("parseDescription", () => {
  it("reads h4/p specification pairs and normalises labels", () => {
    const parsed = parseDescription(SOFTENER_HTML);
    expect(parsed.specs.map((s) => s.label)).toEqual([
      "Product Name",
      "Resin Volume",
      "Water Softened Before Regeneration",
      "Dimensions (mm)",
      "Product Code",
      "Ideal place for installation",
    ]);
    expect(parsed.specs[5].value).toBe("For flats & individual bathrooms");
    expect(parsed.intro[0]).toMatch(/^Hard water/);
    expect(modelOf(parsed.specs)).toBe("111064");
  });

  it("separates Important/Note callouts", () => {
    const parsed = parseDescription(FILTER_HTML);
    expect(parsed.notes).toEqual([
      {
        label: "Important",
        text: "Standard installation is complimentary. Standard plumbing charges are approximately ₹1200.",
      },
    ]);
    expect(guidanceOf(parsed).installNotes).toHaveLength(1);
  });

  it("unescapes descriptions saved as escaped markup", () => {
    const parsed = parseDescription(ESCAPED_HTML);
    expect(parsed.specs).toEqual([]);
    expect(parsed.intro).toEqual([
      "A compact hard-water treatment for washing machines.",
    ]);
    expect(parsed.sections).toEqual([
      {
        heading: "Key Benefits",
        level: 3,
        paragraphs: [],
        bullets: ["Improves detergent lather"],
      },
    ]);
  });

  it("returns empty content for empty input instead of throwing", () => {
    expect(parseDescription("")).toEqual({
      intro: [],
      extra: [],
      specs: [],
      notes: [],
      sections: [],
    });
  });
});

describe("spec helpers", () => {
  it("orders highlights by importance and skips identifiers", () => {
    const labels = specHighlights(parseDescription(SOFTENER_HTML).specs).map(
      (s) => s.label,
    );
    expect(labels[0]).toBe("Water Softened Before Regeneration");
    expect(labels).not.toContain("Product Code");
  });

  it("sorts the description's own maintenance sentences", () => {
    const guidance = guidanceOf(parseDescription(SOFTENER_HTML));
    expect(guidance.maintenance[0]).toMatch(/regeneration using rock salt/);
  });

  it("builds facets and compare rows only from shared labels", () => {
    const a = { _id: "a", description: FILTER_HTML };
    const b = {
      _id: "b",
      description: FILTER_HTML.replace("Floor Standing", "Wall Mounted"),
    };
    expect(specFacets([a, b])).toEqual([
      { label: "Mounting", values: ["Floor Standing", "Wall Mounted"] },
    ]);
    const rows = compareRows([a, b]);
    expect(rows.find((r) => r.label === "Mounting").values).toEqual([
      "Floor Standing",
      "Wall Mounted",
    ]);
  });
});

describe("categoryKind", () => {
  it.each([
    ["Softeners", "softener"],
    ["Ro-Purifiers", "ro"],
    ["Under Counter RO Water Purifiers", "ro"],
    ["Filters", "filter"],
    ["Pressure Pumps", "pump"],
    ["Softener-&-Sand-Filter-Combos", "combo"],
  ])("%s → %s", (title, kind) => expect(categoryKind(title)).toBe(kind));
});

const blog = (over) =>
  blogSummary({
    title: "Untitled",
    slug: over.slug,
    status: "published",
    createdAt: "2026-01-01",
    ...over,
  });

describe("blog relevance", () => {
  const blogs = [
    blog({
      slug: "salt",
      title: "Water Softener Salt Types: Which Salt Is Best?",
      category: { _id: "soft" },
      shortDescription: "Salt guide.",
    }),
    blog({
      slug: "product",
      title: "Kent bathroom softener review",
      product: { _id: "p1" },
    }),
    blog({ slug: "ro", title: "What is TDS?", category: { _id: "ro" } }),
    blog({
      slug: "draft",
      title: "Draft",
      category: { _id: "soft" },
      status: "draft",
    }),
    blog({ slug: "unrelated", title: "Hard water and your skin" }),
  ];

  it("requires an explicit backend relation", () => {
    expect(
      blogScore(blogs[4], { categoryIds: ["soft"], kind: "softener" }),
    ).toBe(0);
  });

  it("ranks product links above category links and drops drafts", () => {
    const result = relatedBlogs(blogs, {
      productIds: ["p1"],
      categoryIds: ["soft"],
      kind: "softener",
    });
    expect(result.map((b) => b.slug)).toEqual(["product", "salt"]);
  });

  it("groups guides under the category's topics", () => {
    const groups = blogsByTopic(
      relatedBlogs(blogs, { categoryIds: ["soft"], kind: "softener" }),
      "softener",
    );
    expect(groups).toEqual([
      {
        key: "salt",
        label: "Salt",
        blogs: [expect.objectContaining({ slug: "salt" })],
      },
    ]);
  });

  it("turns question titles and product notes into FAQs", () => {
    const parsed = parseDescription(FILTER_HTML);
    const faqs = buildFaqs({
      blogs,
      notes: parsed.notes,
      specs: parsed.specs,
      name: "Kent Sand Filter",
    });
    expect(faqs.map((f) => f.id)).toEqual([
      "installation",
      "placement",
      "blog-salt",
    ]);
    expect(faqs[2].href).toBe("/blog/salt");
  });
});

describe("computePicks", () => {
  it("only picks what the data supports", () => {
    const products = [
      {
        _id: "1",
        price: 100,
        discountPrice: 80,
        ratings: 4.5,
        numberOfReviews: 3,
      },
      {
        _id: "2",
        price: 300,
        discountPrice: 150,
        ratings: 0,
        numberOfReviews: 0,
      },
      { _id: "3", price: 50, discountPrice: 0, ratings: 0, numberOfReviews: 0 },
    ];
    expect(computePicks(products).map((p) => [p.key, p.product._id])).toEqual([
      ["rated", "1"],
      ["saving", "2"],
      ["entry", "3"],
    ]);
    expect(computePicks(products.slice(0, 2))).toEqual([]);
  });
});

describe("page builders", () => {
  const ctx = {
    categories: [
      { _id: "soft", title: "Softeners" },
      { _id: "filt", title: "Filters" },
    ],
    subcategories: [
      { _id: "man", title: "Manual-Softeners", category: "soft" },
    ],
    products: [
      {
        _id: "p1",
        title: "Softener",
        category: { _id: "soft" },
        subCategory: { _id: "man" },
        description: SOFTENER_HTML,
        price: 100,
      },
      {
        _id: "p2",
        title: "Softener 2",
        category: { _id: "soft" },
        description: SOFTENER_HTML,
        price: 120,
      },
      {
        _id: "f1",
        title: "Filter",
        category: { _id: "filt" },
        description: FILTER_HTML,
        price: 90,
      },
    ],
    blogs: [
      blog({
        slug: "salt",
        title: "Water Softener Salt Types?",
        category: { _id: "soft" },
        shortDescription: "Salt.",
      }),
    ],
  };

  it("builds category content with complementary filters and guides", () => {
    const content = buildCollectionContent({
      type: "category",
      collection: ctx.categories[0],
      products: ctx.products.slice(0, 2),
      ctx,
    });
    expect(content.kind).toBe("softener");
    expect(content.navigation.subcategories).toEqual([
      expect.objectContaining({ _id: "man", count: 1 }),
    ]);
    expect(content.complements.map((p) => p._id)).toEqual(["f1"]);
    expect(content.complements[0].description).toBeUndefined();
    expect(content.guides.map((b) => b.slug)).toEqual(["salt"]);
  });

  it("builds product content comparing same-category neighbours", () => {
    const content = buildProductContent({ product: ctx.products[0], ctx });
    expect(content.compare.products.map((p) => p._id)).toEqual(["p1", "p2"]);
    expect(content.complements.map((p) => p._id)).toEqual(["f1"]);
  });

  it("strips description HTML from card products", () => {
    expect(cardProduct({ _id: "x", description: "<p>long</p>" })).toEqual({
      _id: "x",
    });
  });
});
