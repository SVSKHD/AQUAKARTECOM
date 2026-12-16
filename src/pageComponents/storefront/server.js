// Server-side loaders for the storefront pages. The V3 pages read the
// storefront endpoints; if those fail for a reason other than "not found",
// the product page falls back to the previous endpoint and layout so a
// backend problem never takes product pages down.
import { toBlogCard } from "@/pageComponents/blogs/library";
import ProductServiceOperations from "@/services/products";
import { getProductPage } from "@/services/storefront";

const OBJECT_ID = /^[a-f\d]{24}$/i;
const TIMEOUT = { timeout: 10000 };

export const isNotFound = (error) => error?.response?.status === 404;

const list = (value) => (Array.isArray(value) ? value : []);

// Guide cards for the page: the card fields only, with the reading time the
// endpoint counted from the article body (the body itself is never sent).
export const guideCards = (guides) =>
  list(guides).map((guide) => {
    const card = toBlogCard(guide);
    return guide.readingMinutes
      ? { ...card, readingMinutes: guide.readingMinutes }
      : card;
  });

// Public review entries, reduced to what the page shows. `user` stays so a
// signed-in customer can find and edit their own review.
export const publicReviews = (response) => {
  const payload = response?.data?.data || response?.data || {};
  const entries = Array.isArray(payload) ? payload : list(payload?.reviews);
  return entries
    .filter((r) => r && Number(r.rating) > 0)
    .map((r) => ({
      _id: String(r._id || ""),
      user: r.user ? String(r.user) : null,
      name: typeof r.name === "string" ? r.name : "",
      rating: Number(r.rating),
      comment: typeof r.comment === "string" ? r.comment : "",
      createdAt: r.createdAt || null,
    }));
};

const loadReviews = async (productId) => {
  try {
    return publicReviews(
      await ProductServiceOperations.GetProductReviews(productId),
    );
  } catch {
    return []; // The summary still comes with the page.
  }
};

// Previous lookup: slug, then id. Returns null when neither matches.
const loadLegacyProduct = async (id) => {
  try {
    const bySlug = await ProductServiceOperations.ProductsByQuery(id);
    if (bySlug?.data?.data)
      return {
        product: bySlug.data.data,
        related: bySlug.data.related || [],
      };
  } catch (error) {
    if (!isNotFound(error)) throw error;
  }
  if (!OBJECT_ID.test(String(id))) return null;
  const byId = await ProductServiceOperations.ProductById(id);
  return byId?.data?.data
    ? { product: byId.data.data, related: byId.data.related || [] }
    : null;
};

// { layout: "v3", props } | { layout: "legacy", props } | null (not found).
// Throws only when both the new and the previous endpoints fail.
export async function loadProductRoute(id) {
  let page;
  try {
    page = await getProductPage(id, TIMEOUT);
  } catch (error) {
    if (isNotFound(error)) return null;
    console.error(
      `Storefront product endpoint failed for "${id}", using the previous page:`,
      error?.message || error,
    );
    const legacy = await loadLegacyProduct(id);
    return legacy ? { layout: "legacy", props: legacy } : null;
  }
  if (!page?.product) return null;

  const reviews = await loadReviews(page.product._id);
  return {
    layout: "v3",
    props: {
      product: page.product,
      collections: {
        categories: list(page.collections?.categories),
        subCategories: list(page.collections?.subCategories),
      },
      related: list(page.related),
      complementary: list(page.complementary),
      guides: guideCards(page.guides),
      reviews,
      reviewSummary: page.reviews || null,
    },
  };
}
