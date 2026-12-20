import CollectionPage from "@/pageComponents/catalog/CollectionPage";
import CategoryServiceOperations from "@/services/category";
import { loadCatalogContext } from "@/services/catalogIndex";
import { buildCollectionContent } from "@/utils/catalogPage";

const DynamicAquaCategory = ({ id, category, related, content }) => (
  <CollectionPage
    type="category"
    id={id}
    initialCollection={category}
    initialProducts={related}
    content={content}
  />
);

export async function getServerSideProps({ params, res }) {
  const { id } = params || {};
  if (!id) return { notFound: true };

  res.setHeader(
    "Cache-Control",
    "public, s-maxage=300, stale-while-revalidate=900",
  );

  try {
    const [categoryResponse, ctx] = await Promise.all([
      CategoryServiceOperations.CategoyByTitle(id),
      loadCatalogContext(),
    ]);
    const category = categoryResponse?.data?.data || null;
    if (!category) return { notFound: true };
    const related = categoryResponse?.data?.relatedProducts || [];

    return {
      props: {
        id,
        category,
        related,
        content: buildCollectionContent({
          type: "category",
          collection: category,
          products: related,
          ctx,
        }),
      },
    };
  } catch (error) {
    console.error(
      `Failed to fetch category "${id}" on server:`,
      error?.message || error,
    );
    if (error?.response?.status === 404) return { notFound: true };

    res.statusCode = 503;
    res.setHeader("Retry-After", "60");
    return {
      props: {
        id,
        category: null,
        related: [],
        content: null,
      },
    };
  }
}

export default DynamicAquaCategory;
