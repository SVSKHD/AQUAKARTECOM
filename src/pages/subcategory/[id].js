import CollectionPage from "@/pageComponents/catalog/CollectionPage";
import SubCategoryServiceOperations from "@/services/subcategory";
import { loadCatalogContext } from "@/services/catalogIndex";
import { buildCollectionContent } from "@/utils/catalogPage";

const DynamicAquaSubCategory = ({ id, subcategory, related, content }) => (
  <CollectionPage
    type="subcategory"
    id={id}
    initialCollection={subcategory}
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
      SubCategoryServiceOperations.SubCategoryByTitle(id),
      loadCatalogContext(),
    ]);
    const subcategory = categoryResponse?.data?.data || null;
    if (!subcategory) return { notFound: true };
    const related = categoryResponse?.data?.relatedProducts || [];

    return {
      props: {
        id,
        subcategory,
        related,
        content: buildCollectionContent({
          type: "subcategory",
          collection: subcategory,
          products: related,
          ctx,
        }),
      },
    };
  } catch (error) {
    console.error(
      `Failed to fetch subcategory "${id}" on server:`,
      error?.message || error,
    );
    if (error?.response?.status === 404) return { notFound: true };

    res.statusCode = 503;
    res.setHeader("Retry-After", "60");
    return {
      props: {
        id,
        subcategory: null,
        related: [],
        content: null,
      },
    };
  }
}

export default DynamicAquaSubCategory;
