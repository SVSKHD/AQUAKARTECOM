// Server-side catalogue index for category, subcategory and product pages.
//
// Pages need the whole category/subcategory list (navigation, complementary
// products) and the blog relations (guides, FAQs). The list endpoints return
// full records (all-blogs is ~1 MB of HTML), so the server fetches them once,
// keeps only the fields pages use, and caches the result for a few minutes.
// Only call this from getServerSideProps.

import axios from "axios";
import { blogSummary } from "@/utils/catalogContent";

const BASE = process.env.NEXT_PUBLIC_API_URL;
const TTL_MS = 5 * 60 * 1000;
const TIMEOUT_MS = 8000;

const cache = new Map();

async function cached(key, load) {
  const hit = cache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  if (hit?.pending) return hit.pending;
  const pending = load()
    .then((value) => {
      cache.set(key, { value, expires: Date.now() + TTL_MS });
      return value;
    })
    .catch((error) => {
      // Serve the last good copy rather than failing the page.
      if (hit?.value) {
        cache.set(key, { value: hit.value, expires: Date.now() + 30_000 });
        return hit.value;
      }
      cache.delete(key);
      throw error;
    });
  cache.set(key, { ...hit, pending });
  return pending;
}

const listOf = (response) => {
  const data = response?.data?.data ?? response?.data;
  return Array.isArray(data) ? data : [];
};

const photo = (record) => record?.photos?.[0]?.secure_url || "";
const idOf = (v) =>
  v && typeof v === "object" ? v._id || "" : v ? String(v) : "";

function collectionSummary(record = {}) {
  return {
    _id: record._id || "",
    title: record.title || "",
    image: photo(record),
    category: idOf(record.category),
  };
}

/** Product fields the listing, comparison and recommendation UI needs. */
export function productSummary(p = {}) {
  return {
    _id: p._id || "",
    title: p.title || "",
    slug: p.slug || "",
    brand: p.brand || "",
    price: p.price ?? 0,
    discountPrice: p.discountPrice ?? 0,
    discountPriceStatus: p.discountPriceStatus ?? false,
    discountPricePercentage: p.discountPricePercentage ?? 0,
    stock: p.stock ?? 0,
    ratings: p.ratings ?? 0,
    numberOfReviews: p.numberOfReviews ?? 0,
    photos: Array.isArray(p.photos) ? p.photos.slice(0, 2) : [],
    category: p.category
      ? { _id: idOf(p.category), title: p.category.title || "" }
      : null,
    subCategory: p.subCategory
      ? { _id: idOf(p.subCategory), title: p.subCategory.title || "" }
      : null,
    categories: Array.isArray(p.categories) ? p.categories.map(idOf) : [],
    subCategories: Array.isArray(p.subCategories)
      ? p.subCategories.map(idOf)
      : [],
    description: p.description || "",
    createdAt: p.createdAt || "",
  };
}

export const catalogIndex = {
  categories: () =>
    cached("categories", async () =>
      listOf(
        await axios.get(`${BASE}/allcategories`, { timeout: TIMEOUT_MS }),
      ).map(collectionSummary),
    ),
  subcategories: () =>
    cached("subcategories", async () =>
      listOf(
        await axios.get(`${BASE}/all-subcategories`, { timeout: TIMEOUT_MS }),
      ).map(collectionSummary),
    ),
  products: () =>
    cached("products", async () =>
      listOf(
        await axios.get(`${BASE}/all-products`, {
          params: { query: "ecom" },
          timeout: TIMEOUT_MS,
        }),
      ).map(productSummary),
    ),
  blogs: () =>
    cached("blogs", async () =>
      listOf(await axios.get(`${BASE}/all-blogs`, { timeout: TIMEOUT_MS }))
        .map(blogSummary)
        .filter((b) => b.slug && (!b.status || b.status === "published")),
    ),
};

/**
 * Everything optional a catalogue page needs, fetched together. Each part
 * fails on its own: a slow blog list leaves guides empty, not the page down.
 */
export async function loadCatalogContext() {
  const [categories, subcategories, products, blogs] = await Promise.allSettled(
    [
      catalogIndex.categories(),
      catalogIndex.subcategories(),
      catalogIndex.products(),
      catalogIndex.blogs(),
    ],
  );
  const value = (r) => (r.status === "fulfilled" ? r.value : []);
  return {
    categories: value(categories),
    subcategories: value(subcategories),
    products: value(products),
    blogs: value(blogs),
  };
}

export function __resetCatalogIndex() {
  cache.clear();
}
