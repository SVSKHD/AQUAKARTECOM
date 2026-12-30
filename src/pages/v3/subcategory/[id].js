import CollectionPageV3 from "@/pageComponents/v3/CollectionPageV3";
import PreviewHead from "@/pageComponents/v3/PreviewHead";
import { collectionName } from "@/pageComponents/v3/catalog";
import { loadCollectionPage } from "@/pageComponents/v3/server";

export default function CollectionPreview(props) {
  return (
    <>
      <PreviewHead title={collectionName(props.collection?.title)} />
      <CollectionPageV3 {...props} />
    </>
  );
}

export async function getServerSideProps({ params, res }) {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  const data = await loadCollectionPage("subcategory", params?.id || "");
  return data ? { props: data } : { notFound: true };
}
