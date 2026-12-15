import ProductPageV3 from "@/pageComponents/v3/ProductPageV3";
import PreviewHead from "@/pageComponents/v3/PreviewHead";
import { productName } from "@/pageComponents/v3/catalog";
import { loadProductPage } from "@/pageComponents/v3/server";

export default function ProductPreview(props) {
  return (
    <>
      <PreviewHead title={productName(props.product?.title)} />
      <ProductPageV3 {...props} />
    </>
  );
}

export async function getServerSideProps({ params, res }) {
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  const data = await loadProductPage(params?.id);
  return data ? { props: data } : { notFound: true };
}
