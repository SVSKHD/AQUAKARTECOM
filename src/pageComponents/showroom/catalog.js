// Read-only views over the live catalogue for the shop showroom (/shop). Every
// value comes from the same product fields the current /shop reads; nothing is
// invented or re-priced here.

const text = (value) => {
  if (value && typeof value === "object") {
    return String(value.title || value.name || "").trim();
  }
  return String(value || "").trim();
};

const isObjectId = (value) => /^[a-f\d]{24}$/i.test(String(value || ""));

// "Kent Sandfilter | Aquakart" -> "Kent Sandfilter"; "kent Excell Plus" keeps
// its words but gets a capital first letter.
export const displayTitle = (product) => {
  const raw = String(product?.title || product?.name || "")
    .replace(/\s*\|\s*aquakart\s*$/i, "")
    .trim();
  return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "Aquakart product";
};

export const displayBrand = (product) => {
  const raw = text(
    product?.brand || product?.brandName || product?.manufacturer,
  );
  if (!raw) return "Aquakart";
  return raw.toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const lookupTitle = (value, lookup) => {
  const raw = text(value);
  const id = String(value?._id || value?.id || raw);
  return lookup?.get(id) || (isObjectId(raw) ? "" : raw);
};

export const buildLookup = (items = []) =>
  new Map(
    items
      .map((item) => [String(item?._id || item?.id || ""), text(item)])
      .filter(([id, title]) => id && title),
  );

export const categoryOf = (product, lookup) =>
  lookupTitle(
    product?.category || product?.categoryTitle || product?.categoryName,
    lookup,
  ) || "Others";

// Subcategory, cleaned for display ("Manual-Softeners" -> "Manual softeners").
// Returns "" when the product has none.
export const subcategoryOf = (product, lookup) =>
  lookupTitle(product?.subCategory || product?.subcategory, lookup);

export const prettyLabel = (value) => {
  const cleaned = String(value || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return "";
  const sentence =
    cleaned.charAt(0).toUpperCase() + cleaned.slice(1).toLowerCase();
  return sentence.replace(/\b(ro|uv|tds)\b/gi, (word) => word.toUpperCase());
};

export const pricing = (product) => {
  const mrp = Number(product?.price) || 0;
  const sale = Number(product?.discountPrice) || 0;
  const onOffer = Boolean(
    product?.discountPriceStatus && sale > 0 && (!mrp || sale < mrp),
  );
  const price = onOffer ? sale : mrp || sale;
  const saving = onOffer && mrp > sale ? mrp - sale : 0;
  return {
    price,
    mrp: saving ? mrp : 0,
    saving,
    percent: saving && mrp ? Math.round((saving / mrp) * 100) : 0,
  };
};

export const stockOf = (product) => {
  if (typeof product?.inStock === "boolean") {
    return { inStock: product.inStock, count: null };
  }
  const count = Number(
    product?.stock ?? product?.stockQuantity ?? product?.availableStock,
  );
  if (!Number.isFinite(count)) return { inStock: true, count: null };
  return { inStock: count > 0, count };
};

export const photoUrl = (photo) =>
  typeof photo === "string"
    ? photo
    : photo?.delivery_url || photo?.secure_url || photo?.url || "";

export const photosOf = (product) =>
  (Array.isArray(product?.photos) ? product.photos : [])
    .map(photoUrl)
    .filter(Boolean);

export const productHref = (product) => {
  if (product?.slug) return `/product/${product.slug}`;
  if (product?._id) return `/product/${product._id}`;
  return "/shop";
};

export const productKey = (product, index = 0) =>
  String(product?._id || product?.id || product?.slug || index);

export const plainText = (html, max = 0) => {
  // Some descriptions are stored HTML-escaped ("&lt;h2&gt;"): unescape the
  // angle brackets first so the tags are stripped too.
  const value = String(html || "")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&#39;|&rsquo;/gi, "’")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
  if (!max || value.length <= max) return value;
  const cut = value.slice(0, max);
  return `${cut.slice(0, cut.lastIndexOf(" ") > 0 ? cut.lastIndexOf(" ") : max)}…`;
};

export const searchText = (product, categoryLookup, subcategoryLookup) =>
  [
    displayTitle(product),
    displayBrand(product),
    categoryOf(product, categoryLookup),
    prettyLabel(subcategoryOf(product, subcategoryLookup)),
    product?.keywords,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();

const inr = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 0,
});
export const formatINR = (value) => inr.format(Number(value) || 0);

// "today", "yesterday", "3 days ago", "2 weeks ago" from an ISO date and a
// clock reading taken after mount (keeps SSR and hydration identical).
export const relativeDay = (iso, now) => {
  const then = iso ? Date.parse(iso) : NaN;
  if (!Number.isFinite(then) || !now) return "";
  const days = Math.max(0, Math.floor((now - then) / 86400000));
  if (days === 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 14) return `${days} days ago`;
  if (days < 60) return `${Math.floor(days / 7)} weeks ago`;
  return `${Math.floor(days / 30)} months ago`;
};

export const SORTS = [
  ["recommended", "Recommended"],
  ["popular", "Most chosen"],
  ["price-low", "Price: low to high"],
  ["price-high", "Price: high to low"],
  ["rating", "Top rated"],
  ["saving", "Biggest saving"],
];
