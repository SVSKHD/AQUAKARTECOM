// Builds the extra, server-computed content for category, subcategory and
// product pages from the catalogue index. Pure: the same input always gives
// the same output, so pages render identically on the server and client.

import {
  COMPLEMENTS,
  blogsByTopic,
  buildFaqs,
  categoryKind,
  compareRows,
  parseDescription,
  relatedBlogs,
} from "@/utils/catalogContent";

const idOf = (v) =>
  v && typeof v === "object" ? v._id || "" : v ? String(v) : "";

/** A product as sent to the browser for cards: no description HTML. */
export function cardProduct(p = {}) {
  const { description, ...rest } = p;
  void description;
  return rest;
}

function productCategoryIds(p) {
  return [idOf(p?.category), ...(p?.categories || []).map(idOf)].filter(
    Boolean,
  );
}

function productSubIds(p) {
  return [idOf(p?.subCategory), ...(p?.subCategories || []).map(idOf)].filter(
    Boolean,
  );
}

function countBy(products, idsOf) {
  const counts = new Map();
  for (const p of products)
    for (const id of new Set(idsOf(p)))
      counts.set(id, (counts.get(id) || 0) + 1);
  return counts;
}

/** Category + subcategory navigation with live product counts. */
export function buildNavigation(ctx) {
  const catCounts = countBy(ctx.products, productCategoryIds);
  const subCounts = countBy(ctx.products, productSubIds);
  return {
    categories: ctx.categories.map((c) => ({
      ...c,
      count: catCounts.get(c._id) || 0,
    })),
    subcategories: ctx.subcategories.map((s) => ({
      ...s,
      count: subCounts.get(s._id) || 0,
    })),
  };
}

function complementsFor(kind, ctx, excludeIds, limit = 6) {
  const wanted = COMPLEMENTS[kind] || [];
  if (!wanted.length) return [];
  const kindOfCategory = new Map(
    ctx.categories.map((c) => [c._id, categoryKind(c.title)]),
  );
  const exclude = new Set(excludeIds);
  return ctx.products
    .filter((p) => !exclude.has(p._id))
    .map((p) => ({
      p,
      rank: wanted.indexOf(kindOfCategory.get(idOf(p.category))),
    }))
    .filter((x) => x.rank >= 0)
    .sort(
      (a, b) => a.rank - b.rank || Number(b.p.ratings) - Number(a.p.ratings),
    )
    .slice(0, limit)
    .map((x) => cardProduct(x.p));
}

/**
 * Category or subcategory page content.
 * @param {"category"|"subcategory"} type
 */
export function buildCollectionContent({
  type,
  collection,
  products = [],
  ctx,
}) {
  if (!collection) return null;
  const nav = buildNavigation(ctx);
  const id = collection._id;
  const parentId = type === "subcategory" ? idOf(collection.category) : id;
  const parent = nav.categories.find((c) => c._id === parentId) || null;
  const kindSource =
    type === "subcategory"
      ? `${parent?.title || ""} ${collection.title}`
      : collection.title;
  const kind = categoryKind(kindSource);

  const productIds = products.map((p) => p._id);
  const blogs = relatedBlogs(
    ctx.blogs,
    {
      productIds,
      subCategoryIds:
        type === "subcategory"
          ? [id]
          : nav.subcategories
              .filter((s) => s.category === id)
              .map((s) => s._id),
      categoryIds: parentId ? [parentId] : [],
      kind,
    },
    24,
  );

  return {
    type,
    kind,
    parent: parent ? { _id: parent._id, title: parent.title } : null,
    navigation: {
      categories: nav.categories.filter(
        (c) => c.count > 0 || c._id === parentId,
      ),
      // Subcategories of this category that actually hold products.
      subcategories: nav.subcategories.filter((s) => s.category === parentId),
    },
    topics: blogsByTopic(blogs, kind),
    guides: blogs.slice(0, 9),
    faqs: buildFaqs({ blogs }),
    compare: products.length > 1 ? compareRows(products) : [],
    complements: complementsFor(kind, ctx, productIds, 4),
  };
}

/** Product page content: guides, comparison with neighbours, complements. */
export function buildProductContent({ product, ctx }) {
  if (!product) return null;
  const parsed = parseDescription(product.description);
  const categoryIds = productCategoryIds(product);
  const subIds = productSubIds(product);
  const category = ctx.categories.find((c) => categoryIds.includes(c._id));
  const kind = categoryKind(category?.title || product.category?.title || "");

  const blogs = relatedBlogs(
    ctx.blogs,
    { productIds: [product._id], subCategoryIds: subIds, categoryIds, kind },
    12,
  );

  // Neighbours in the same category, closest in price first.
  const price = (p) => Number(p.discountPrice) || Number(p.price) || 0;
  const neighbours = ctx.products
    .filter(
      (p) =>
        p._id !== product._id &&
        productCategoryIds(p).some((id) => categoryIds.includes(id)),
    )
    .sort(
      (a, b) =>
        Math.abs(price(a) - price(product)) -
        Math.abs(price(b) - price(product)),
    )
    .slice(0, 2);
  const compareSet = neighbours.length ? [product, ...neighbours] : [];

  const name = String(product.title || "")
    .replace(/\s*\|\s*aquakart\s*$/i, "")
    .trim();
  return {
    kind,
    category: category ? { _id: category._id, title: category.title } : null,
    // Only a subcategory that belongs to the product's category (some
    // records point at another category's subcategory).
    subcategory: (() => {
      const sub = ctx.subcategories.find(
        (s) =>
          subIds.includes(s._id) && (!category || s.category === category._id),
      );
      return sub ? { _id: sub._id, title: sub.title } : null;
    })(),
    guides: blogs.slice(0, 6),
    faqs: buildFaqs({ blogs, notes: parsed.notes, specs: parsed.specs, name }),
    compare: compareSet.length
      ? { products: compareSet.map(cardProduct), rows: compareRows(compareSet) }
      : null,
    complements: complementsFor(
      kind,
      ctx,
      [product._id, ...neighbours.map((p) => p._id)],
      4,
    ),
  };
}
