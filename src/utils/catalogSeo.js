// SEO builders for product, category and subcategory pages. Pure functions
// over the catalogue API shapes, shared by today's pages and the V3 pages so
// titles, descriptions, canonicals and JSON-LD are built one way. Values come
// only from fields the CRM stores; nothing is invented.

export const SITE_URL = "https://aquakart.co.in";

const text = (value) => (typeof value === "string" ? value.trim() : "");

export const stripHtml = (value) =>
  text(String(value ?? ""))
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/\s+/g, " ")
    .trim();

// "Kent Automatic Water Softener 25 | Aquakart" -> "Kent Automatic Water Softener 25"
// "Aquakart | Softeners" -> "Softeners"
export const cleanTitle = (title) =>
  text(title)
    .replace(/^\s*aquakart\s*[|–-]\s*/i, "")
    .replace(/\s*[|–-]\s*aquakart\s*$/i, "")
    .trim();

// Collection titles are stored URL-style ("Wall-Mount-Ro-Purifiers"); shown
// as words with RO kept as an acronym.
export const collectionName = (title) =>
  cleanTitle(title)
    .replace(/-/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\bro\b/gi, "RO")
    .trim();

// Brands are stored as "Kent", " Kent" and "kent". One spelling: trimmed, and
// a word typed all in lower case gets a capital first letter.
export const brandName = (brand) =>
  text(brand)
    .split(/\s+/)
    .filter(Boolean)
    .map((word) =>
      word === word.toLowerCase()
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : word,
    )
    .join(" ");

// A snippet that ends on a whole word, with an ellipsis only when cut.
export const metaDescription = (value, max = 160) => {
  const plain = stripHtml(value);
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const words = (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut)
    .replace(/[\s,;:.–-]+$/, "")
    .trim();
  return `${words}…`;
};

export const absoluteUrl = (path = "/") =>
  /^https?:\/\//i.test(path)
    ? path
    : `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;

// Canonicals never carry a query string or hash (tracking links included).
export const canonicalUrl = (path = "/") =>
  absoluteUrl(String(path).split(/[?#]/)[0] || "/");

export const productPath = (product) =>
  `/product/${encodeURIComponent(text(product?.slug) || String(product?._id || ""))}`;

export const collectionPath = (type, title) =>
  `/${type === "subcategory" ? "subcategory" : "category"}/${encodeURIComponent(text(title))}`;

const positive = (value) => {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
};

// The price checkout charges: the discount price when it is switched on and
// lower than the list price.
export const offerPrice = (product) => {
  const price = positive(product?.price);
  const discounted = product?.discountPriceStatus
    ? positive(product?.discountPrice)
    : null;
  return discounted && (!price || discounted < price) ? discounted : price;
};

export const stockCount = (stock) => {
  const n = Number(typeof stock === "string" ? stock.trim() : stock);
  return Number.isFinite(n) ? n : 0;
};

export const availabilityOf = (product) =>
  stockCount(product?.stock) > 0
    ? "https://schema.org/InStock"
    : "https://schema.org/OutOfStock";

// One SKU everywhere: the stored SKU, else the product code, else the id.
export const skuOf = (product) =>
  text(product?.sku) || text(product?.code) || String(product?._id || "");

// Rating summary from the product record or a { average, count } summary.
// Null when nobody has rated it, so no empty AggregateRating is emitted.
export const ratingOf = (product, summary) => {
  const reviews = Array.isArray(product?.reviews) ? product.reviews : [];
  const rated = reviews
    .map((r) => Number(r?.rating))
    .filter((n) => Number.isFinite(n) && n > 0);
  const count =
    positive(summary?.count) ||
    positive(product?.numberOfReviews) ||
    rated.length ||
    0;
  const value =
    positive(summary?.average) ||
    positive(typeof product?.ratings === "number" ? product.ratings : null) ||
    (rated.length ? rated.reduce((a, b) => a + b, 0) / rated.length : null);
  if (!count || !value) return null;
  return { value: Math.round(value * 10) / 10, count };
};

const photoUrls = (photos) =>
  (Array.isArray(photos) ? photos : [photos])
    .map((p) =>
      typeof p === "string" ? p : p?.secure_url || p?.delivery_url || p?.url,
    )
    .filter(Boolean);

const gtinField = (gtin) => {
  const value = String(gtin ?? "").trim();
  return /^\d{8}$|^\d{12,14}$/.test(value)
    ? { [`gtin${value.length}`]: value }
    : {};
};

const CONDITIONS = {
  used: "https://schema.org/UsedCondition",
  refurbished: "https://schema.org/RefurbishedCondition",
};

// schema.org Product with its Offer, for a product page or a list entry.
export const productNode = (product, { rating, description } = {}) => {
  const url = canonicalUrl(productPath(product));
  const price = offerPrice(product);
  const brand = brandName(product?.brand);
  const images = photoUrls(product?.photos);
  const stars = rating === undefined ? ratingOf(product) : rating;
  return {
    "@type": "Product",
    "@id": `${url}#product`,
    name: cleanTitle(product?.title) || "Aquakart product",
    url,
    image: images.length ? images : undefined,
    description:
      description || metaDescription(product?.description, 300) || undefined,
    sku: skuOf(product) || undefined,
    mpn: text(product?.mpn) || undefined,
    ...gtinField(product?.gtin),
    brand: brand ? { "@type": "Brand", name: brand } : undefined,
    offers: price
      ? {
          "@type": "Offer",
          url,
          priceCurrency: "INR",
          price,
          availability: availabilityOf(product),
          itemCondition:
            CONDITIONS[product?.condition] || "https://schema.org/NewCondition",
        }
      : undefined,
    aggregateRating: stars
      ? {
          "@type": "AggregateRating",
          ratingValue: stars.value,
          reviewCount: stars.count,
          bestRating: 5,
          worstRating: 1,
        }
      : undefined,
  };
};

// items: [{ name, path }]; the last item is the page itself.
export const breadcrumbNode = (items, pageUrl) => ({
  "@type": "BreadcrumbList",
  "@id": `${pageUrl}#breadcrumb`,
  itemListElement: items.map((item, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: item.name,
    item: canonicalUrl(item.path),
  })),
});

const asRecord = (value) =>
  value && typeof value === "object" && value.title ? value : null;
const idOf = (value) =>
  value && typeof value === "object" ? String(value._id || "") : text(value);

// Home > category > subcategory > product. The subcategory is shown only
// when it sits under the category shown, so the trail is always a real path.
export const productTrail = (product, { categories, subCategories } = {}) => {
  const category =
    asRecord(product?.category) ||
    (Array.isArray(categories) ? categories.find(asRecord) : null) ||
    null;
  const subPool = [
    asRecord(product?.subCategory),
    ...(Array.isArray(subCategories) ? subCategories : []),
  ].filter(asRecord);
  const subcategory =
    subPool.find(
      (sub) =>
        !category || !sub.category || idOf(sub.category) === idOf(category),
    ) || null;
  return [
    { name: "Home", path: "/" },
    category && {
      name: collectionName(category.title),
      path: collectionPath("category", category.title),
    },
    subcategory && {
      name: collectionName(subcategory.title),
      path: collectionPath("subcategory", subcategory.title),
    },
    {
      name: cleanTitle(product?.title) || "Product",
      path: productPath(product),
    },
  ].filter(Boolean);
};

export const productSeo = (product, { collections, reviews } = {}) => {
  const name = cleanTitle(product?.title) || "Aquakart product";
  const url = canonicalUrl(productPath(product));
  const description = metaDescription(product?.description);
  const rating = ratingOf(product, reviews);
  const trail = productTrail(product, collections);
  return {
    title: `${name} | Aquakart`,
    name,
    description,
    url,
    image: photoUrls(product?.photos)[0] || "",
    rating,
    trail,
    jsonLd: [productNode(product, { rating }), breadcrumbNode(trail, url)],
  };
};

// Category or subcategory page. parent is the subcategory's category.
export const collectionSeo = ({ type, collection, parent, products = [] }) => {
  const name = collectionName(collection?.title) || "Collection";
  const path = collectionPath(type, collection?.title);
  const url = canonicalUrl(path);
  // seoTitle, metaDescription and h1 are the CRM's collection content
  // fields (empty until staff fill them in).
  const metaTitle = cleanTitle(collection?.seoTitle);
  const description =
    metaDescription(collection?.metaDescription || collection?.description) ||
    `Shop ${name.toLowerCase()} at Aquakart.`;
  const trail = [
    { name: "Home", path: "/" },
    type === "subcategory" &&
      asRecord(parent) && {
        name: collectionName(parent.title),
        path: collectionPath("category", parent.title),
      },
    { name, path },
  ].filter(Boolean);
  const listed = products.filter((p) => p && (p.slug || p._id));
  return {
    title: `${metaTitle || name} | Aquakart`,
    name,
    description,
    url,
    image: photoUrls(collection?.photos)[0] || "",
    trail,
    jsonLd: [
      {
        "@type": "CollectionPage",
        "@id": `${url}#page`,
        url,
        name,
        description,
        breadcrumb: { "@id": `${url}#breadcrumb` },
        mainEntity: listed.length
          ? {
              "@type": "ItemList",
              "@id": `${url}#products`,
              numberOfItems: listed.length,
              itemListElement: listed.map((product, index) => ({
                "@type": "ListItem",
                position: index + 1,
                url: canonicalUrl(productPath(product)),
                name: cleanTitle(product.title) || undefined,
              })),
            }
          : undefined,
      },
      breadcrumbNode(trail, url),
    ],
  };
};

// JSON for a <script type="application/ld+json">, safe inside HTML.
export const jsonLdString = (nodes) =>
  JSON.stringify({
    "@context": "https://schema.org",
    "@graph": (Array.isArray(nodes) ? nodes : [nodes]).filter(Boolean),
  }).replace(/</g, "\\u003c");
