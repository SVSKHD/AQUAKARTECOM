import ShowroomPage from "@/pageComponents/showroom";
import { getServerSideProps as getShopProps } from "./shop";

// Review-only prototype of the redesigned shop. Same data and server loader as
// /shop; marked noindex (seo config "shop-preview") and kept out of the
// sitemap until it is approved and replaces /shop.
const ShopPreview = ({
  products = [],
  error = "",
  categories = [],
  subcategories = [],
}) => (
  <ShowroomPage
    initialProducts={products}
    initialError={error}
    initialCategories={categories}
    initialSubcategories={subcategories}
  />
);

export const getServerSideProps = getShopProps;

export default ShopPreview;
