// Storefront V3 view models. Pure functions over the catalogue API shapes, so
// the pages render the same thing on the server and the client and every
// figure shown can be traced to a field the CRM stores. Nothing here invents
// a value: a spec the description does not state is simply absent.
import { parseDescription } from "@/pageComponents/aqua/productDescription";

export const V3_BASE = "/v3";

const text = (value) => (typeof value === "string" ? value.trim() : "");

// "Kent Automatic Water Softener 25 | Aquakart" -> "Kent Automatic Water Softener 25"
export const productName = (title) =>
  text(title)
    .replace(/\s*[|–-]\s*aquakart\s*$/i, "")
    .trim();

// Collection titles are stored as URL-ish strings ("Ro-Purifiers",
// "Wall-Mount-Ro-Purifiers"). Shown as words, with RO kept as an acronym.
export const collectionName = (title) =>
  text(title)
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\bro\b/gi, "RO")
    .trim();

export const collectionHref = (type, title) =>
  `${V3_BASE}/${type}/${encodeURIComponent(text(title))}`;

export const productHref = (product) =>
  `${V3_BASE}/product/${encodeURIComponent(product?.slug || product?._id || "")}`;

const idOf = (value) =>
  value && typeof value === "object" ? String(value._id || "") : text(value);

export const sameId = (a, b) => Boolean(idOf(a)) && idOf(a) === idOf(b);

const toNumber = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export const priceOf = (product) => {
  const price = toNumber(product?.price);
  const discounted = product?.discountPriceStatus
    ? toNumber(product?.discountPrice)
    : null;
  if (discounted && price && discounted < price) {
    return {
      price: discounted,
      mrp: price,
      offPercent: Math.round(((price - discounted) / price) * 100),
    };
  }
  return { price: discounted || price, mrp: null, offPercent: 0 };
};

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 });
export const formatInr = (value) =>
  value == null ? "" : `₹${inr.format(Math.round(value))}`;
export const formatNumber = (value) => (value == null ? "" : inr.format(value));

const stockOf = (stock) => {
  const n = Number(typeof stock === "string" ? stock.trim() : stock);
  return Number.isFinite(n) ? n : 0;
};

// The leading number of a spec value: "Up to 3000 L/hr" -> 3000.
const leadingNumber = (value) => {
  const match = text(value)
    .replace(/,/g, "")
    .match(/(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) : null;
};

const SPEC_KEYS = [
  ["resin", /^resin (volume|capacity)/i],
  ["flow", /^flow rate/i],
  ["dimensions", /^dimensions/i],
  ["power", /power consumption/i],
  ["mounting", /^mounting/i],
  ["weight", /weight/i],
];

// Specs read from the description's label/value pairs.
export const specsOf = (blocks) => {
  const facts = blocks.flatMap((b) => (b.kind === "facts" ? b.items : []));
  const specs = {};
  for (const [key, pattern] of SPEC_KEYS) {
    const fact = facts.find((f) => pattern.test(f.label));
    if (fact) specs[key] = fact.value;
  }
  const resinLitres = specs.resin ? leadingNumber(specs.resin) : null;
  const flowLph = specs.flow ? leadingNumber(specs.flow) : null;
  const flowIsMax = /up to|max/i.test(specs.flow || "");
  const flowReading = flowLph
    ? `${flowIsMax ? "up to " : ""}${formatNumber(flowLph)} L/h`
    : "";
  return { ...specs, resinLitres, flowLph, flowIsMax, flowReading, facts };
};

// "25 L resin · up to 3,000 L/h", the instrument reading shown on cards and
// beside the title. Only figures the description states.
export const readingOf = (specs) => {
  const parts = [];
  if (specs.resinLitres)
    parts.push(`${formatNumber(specs.resinLitres)} L resin`);
  if (specs.flowLph)
    parts.push(
      `${specs.flowIsMax ? "up to " : ""}${formatNumber(specs.flowLph)} L/h`,
    );
  return parts.join(" · ");
};

// What kind of product this is, from its category and title. Decides which
// flow drawing (if any) the product page shows.
export const kindOf = (product) => {
  const words = `${product?.category?.title || ""} ${product?.title || ""}`;
  if (/soften/i.test(words)) return "softener";
  if (/\bro\b|purifier/i.test(words)) return "ro";
  if (/filter/i.test(words)) return "filter";
  if (/pump/i.test(words)) return "pump";
  return "other";
};

const photoUrls = (product) =>
  (Array.isArray(product?.photos) ? product.photos : [])
    .map((p) => text(p?.secure_url))
    .filter(Boolean);

export const productView = (product = {}) => {
  const blocks = parseDescription(product.description);
  const specs = specsOf(blocks);
  const photos = photoUrls(product);
  const reviews = (Array.isArray(product.reviews) ? product.reviews : [])
    .filter((r) => Number(r?.rating) > 0)
    .map((r) => ({
      id: String(r._id || `${r.name}-${r.createdAt}`),
      name: text(r.name) || "Anonymous",
      rating: Number(r.rating),
      comment: text(r.comment),
      createdAt: r.createdAt || null,
    }))
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  const reviewCount = toNumber(product.numberOfReviews) || reviews.length;
  const rating =
    toNumber(product.ratings) ||
    (reviews.length
      ? reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length
      : null);
  const stock = stockOf(product.stock);

  return {
    id: String(product._id || ""),
    href: productHref(product),
    name: productName(product.title) || "Aquakart product",
    brand: text(product.brand),
    kind: kindOf(product),
    categoryId: idOf(product.category),
    subCategoryId: idOf(product.subCategory),
    photos,
    image: photos[0] || "",
    ...priceOf(product),
    stock,
    inStock: stock > 0,
    rating: reviewCount ? rating : null,
    reviewCount: reviewCount || 0,
    reviews,
    specs,
    reading: readingOf(specs),
    blocks,
  };
};

// First paragraph(s) up to `max` sentences, for heroes and card lines.
export const firstSentences = (value, max = 2) => {
  const plain = text(value)
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const sentences =
    plain.match(/[^.!?]+[.!?]+(\s|$)/g) || (plain ? [plain] : []);
  const lead = sentences.slice(0, max).join("").trim();
  const rest = sentences.slice(max).join("").trim();
  return { lead, rest };
};

// Products that share this one's subcategory, else its category; never the
// product itself. Used for the comparison and the alternatives row.
export const alternativesOf = (view, others) => {
  const pool = others.filter((o) => o.id && o.id !== view.id);
  const sameSub = view.subCategoryId
    ? pool.filter((o) => o.subCategoryId === view.subCategoryId)
    : [];
  return sameSub.length ? sameSub : pool;
};

// The capacity ladder: products with a stated resin volume, smallest first.
export const ladderOf = (views) =>
  views
    .filter((v) => v.specs.resinLitres)
    .sort(
      (a, b) =>
        a.specs.resinLitres - b.specs.resinLitres ||
        (a.price || 0) - (b.price || 0),
    );

// Rows of the selection table that at least one product fills.
export const COMPARE_ROWS = [
  {
    key: "price",
    label: "Price",
    value: (v) => formatInr(v.price),
    mono: true,
  },
  {
    key: "resin",
    label: "Resin volume",
    value: (v) => v.specs.resin,
    mono: true,
  },
  { key: "flow", label: "Flow rate", value: (v) => v.specs.flow, mono: true },
  {
    key: "dimensions",
    label: "Dimensions (mm)",
    value: (v) => v.specs.dimensions,
    mono: true,
  },
  { key: "power", label: "Power", value: (v) => v.specs.power, mono: true },
  { key: "mounting", label: "Mounting", value: (v) => v.specs.mounting },
];

export const compareRowsFor = (views) =>
  COMPARE_ROWS.filter((row) => views.some((v) => text(row.value(v))));

// Published guides for a page, most specific first: tied to the product,
// then the subcategory, then the category. Drafts never reach here (the
// public endpoint filters them) but are dropped again to be safe.
export const guidesFor = (
  posts,
  { blogId = "", productId = "", subCategoryId = "", categoryId = "" },
  limit = 3,
) => {
  const score = (post) => {
    if (blogId && sameId(post._id, blogId)) return 4;
    if (productId && sameId(post.product, productId)) return 3;
    if (subCategoryId && sameId(post.subCategory, subCategoryId)) return 2;
    if (categoryId && sameId(post.category, categoryId)) return 1;
    return 0;
  };
  return posts
    .filter((post) => post && post.status !== "draft")
    .map((post) => ({ post, score: score(post) }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        new Date(b.post.createdAt || 0) - new Date(a.post.createdAt || 0),
    )
    .slice(0, limit)
    .map((entry) => entry.post);
};

export const SORTS = [
  { key: "featured", label: "Featured" },
  { key: "price-asc", label: "Price: low to high" },
  { key: "price-desc", label: "Price: high to low" },
  { key: "capacity", label: "Capacity" },
];

export const filterProducts = (
  views,
  { query = "", subCategoryId = "", brand = "", sort = "featured" } = {},
) => {
  const q = query.trim().toLowerCase();
  const list = views.filter(
    (v) =>
      (!q || `${v.name} ${v.brand}`.toLowerCase().includes(q)) &&
      (!subCategoryId || v.subCategoryId === subCategoryId) &&
      (!brand || v.brand.toLowerCase() === brand.toLowerCase()),
  );
  const by = {
    "price-asc": (a, b) => (a.price || Infinity) - (b.price || Infinity),
    "price-desc": (a, b) => (b.price || 0) - (a.price || 0),
    capacity: (a, b) =>
      (a.specs.resinLitres || Infinity) - (b.specs.resinLitres || Infinity),
  }[sort];
  return by ? [...list].sort(by) : list;
};
