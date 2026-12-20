import { useState } from "react";
import ShowroomCard from "@/pageComponents/showroom/ShowroomCard";
import QuickView from "@/pageComponents/showroom/QuickView";
import useShowroomActions from "@/pageComponents/showroom/useShowroomActions";
import useAssistant, { productAssistantPrompt } from "@/utils/assistant";

// The one product card for every page that lists products (category,
// subcategory, planner, blogs, softeners page), so it looks and behaves like
// the shop: cart, save, compare and a quick view with the photo gallery. The
// quick view mounts on first open and then stays, so it can animate closed.
const StoreProductCard = ({
  product,
  view = "grid",
  priority = false,
  subcategory = "",
}) => {
  const actions = useShowroomActions();
  const { openAssistant } = useAssistant();
  const [quick, setQuick] = useState({ open: false, mounted: false });

  if (!product) return null;

  const close = () => setQuick((state) => ({ ...state, open: false }));
  const askAqua = (item) => {
    close();
    // After the sheet has handed focus back, so the assistant takes it next.
    window.setTimeout(() => openAssistant(productAssistantPrompt(item)), 260);
  };

  return (
    <>
      <ShowroomCard
        product={product}
        view={view}
        priority={priority}
        subcategory={subcategory}
        actions={actions}
        onQuickView={() => setQuick({ open: true, mounted: true })}
      />
      {quick.mounted ? (
        <QuickView
          open={quick.open}
          product={product}
          subcategory={subcategory}
          actions={actions}
          onClose={close}
          onAskAqua={askAqua}
        />
      ) : null}
    </>
  );
};

export default StoreProductCard;
