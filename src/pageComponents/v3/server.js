// Server-side loaders for the V3 prototype routes. They call only endpoints
// the live pages already use, so the prototype needs no backend change.
import BlogServiceOperations from "@/services/blog";
import CategoryServiceOperations from "@/services/category";
import ProductServiceOperations from "@/services/products";
import SubCategoryServiceOperations from "@/services/subcategory";
import { toBlogCard } from "@/pageComponents/blogs/library";

import { guidesFor } from "./catalog";

const OBJECT_ID = /^[a-f\d]{24}$/i;

const settle = async (promise, fallback) => {
  try {
    return await promise;
  } catch (error) {
    if (error?.response?.status === 404) return fallback;
    throw error;
  }
};

const listOf = (response, key = "data") =>
  Array.isArray(response?.data?.[key]) ? response.data[key] : [];

// Blogs and subcategories are extras: if they fail the page still renders.
const extras = async () => {
  const [subs, blogs] = await Promise.allSettled([
    SubCategoryServiceOperations.AllSubcategories(),
    BlogServiceOperations.AllBlogs(),
  ]);
  return {
    subcategories: subs.status === "fulfilled" ? listOf(subs.value) : [],
    blogs: blogs.status === "fulfilled" ? listOf(blogs.value) : [],
  };
};

const cardsFor = (blogs, ids) => guidesFor(blogs, ids).map(toBlogCard);

export async function loadProductPage(id) {
  let product = null;
  let related = [];
  const bySlug = await settle(
    ProductServiceOperations.ProductsByQuery(id),
    null,
  );
  if (bySlug?.data?.data) {
    product = bySlug.data.data;
    related = bySlug.data.related || [];
  } else if (OBJECT_ID.test(String(id))) {
    const byId = await settle(ProductServiceOperations.ProductById(id), null);
    product = byId?.data?.data || null;
    related = byId?.data?.related || [];
  }
  if (!product) return null;

  const { subcategories, blogs } = await extras();
  const subCategoryId =
    typeof product.subCategory === "object"
      ? product.subCategory?._id
      : product.subCategory;
  return {
    product,
    related,
    subcategories,
    posts: cardsFor(blogs, {
      blogId: product.blog?._id || product.blog || "",
      productId: product._id,
      subCategoryId: subCategoryId || "",
      categoryId: product.category?._id || product.category || "",
    }),
  };
}

export async function loadCollectionPage(type, title) {
  const response = await settle(
    type === "category"
      ? CategoryServiceOperations.CategoyByTitle(encodeURIComponent(title))
      : SubCategoryServiceOperations.SubCategoryByTitle(
          encodeURIComponent(title),
        ),
    null,
  );
  const collection = response?.data?.data || null;
  if (!collection) return null;

  const { subcategories, blogs } = await extras();
  const parent =
    type === "subcategory" &&
    collection.category &&
    typeof collection.category === "object"
      ? collection.category
      : null;
  return {
    type,
    collection,
    parent,
    products: listOf(response, "relatedProducts"),
    subcategories,
    posts: cardsFor(
      blogs,
      type === "category"
        ? { categoryId: collection._id }
        : { subCategoryId: collection._id, categoryId: parent?._id || "" },
    ),
  };
}
