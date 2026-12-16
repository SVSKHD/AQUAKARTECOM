import AquaProductSeo from "@/components/Layout/seo/productSeo";
import AquaProductRevamp from "@/pageComponents/products/AquaProductRevamp";
import ProductPage from "@/pageComponents/storefront/ProductPage";
import {
  isNotFound,
  loadProductRoute,
} from "@/pageComponents/storefront/server";
import { productSeo, stockCount } from "@/utils/catalogSeo";

const FALLBACK_IMAGE =
  "https://res.cloudinary.com/aquakartproducts/image/upload/v1695408027/android-chrome-384x384_ijvo24.png";

const keywordsOf = (product) =>
  Array.isArray(product?.keywords)
    ? product.keywords.join(", ")
    : product?.keywords || "aquakart products, online water purifiers";

function AquaDynamicProduct({ layout, error, ...page }) {
  if (error || !page.product) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <h1 className="text-2xl font-semibold text-slate-900">
          Something went wrong
        </h1>
        <p className="mt-3 max-w-md text-sm text-slate-600">
          {error || "Failed to fetch product data. Please try again later."}
        </p>
      </div>
    );
  }

  const { product } = page;
  const seo = productSeo(product, {
    collections: page.collections,
    reviews: page.reviewSummary,
  });
  const seoPayload = {
    title: seo.title,
    keywords: keywordsOf(product),
    url: seo.url,
    photos:
      Array.isArray(product.photos) && product.photos.length > 0
        ? product.photos
        : [{ secure_url: FALLBACK_IMAGE }],
    follow: true,
    description: seo.description,
    jsonLd: seo.jsonLd,
  };

  return (
    <>
      <AquaProductSeo product={seoPayload} />
      {layout === "legacy" ? (
        // Shown only while the storefront endpoint is failing.
        <AquaProductRevamp
          product={product}
          related={page.related || []}
          stockCount={stockCount(product.stock)}
          fallbackImage={FALLBACK_IMAGE}
        />
      ) : (
        <ProductPage {...page} />
      )}
    </>
  );
}

export const getServerSideProps = async ({ params, res }) => {
  const { id } = params || {};
  if (!id) return { notFound: true };

  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=900",
  );

  try {
    const route = await loadProductRoute(id);
    if (!route) return { notFound: true };
    return { props: { layout: route.layout, ...route.props, error: "" } };
  } catch (error) {
    console.error(
      `Failed to fetch product "${id}" on server:`,
      error?.message || error,
    );
    if (isNotFound(error)) return { notFound: true };

    res.statusCode = 503;
    res.setHeader("Retry-After", "60");
    res.setHeader("Cache-Control", "no-store");
    return {
      props: {
        layout: "error",
        product: null,
        error: "Failed to fetch product data. Please try again later.",
      },
    };
  }
};

export default AquaDynamicProduct;
