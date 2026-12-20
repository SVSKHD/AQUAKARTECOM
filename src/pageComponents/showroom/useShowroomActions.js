import { useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import useProduct from "@/utils/product";
import AquaToast from "@/components/reusables/react-toastify";
import { MAX_COMPARE_ITEMS } from "@/store/reducers/compareDataReducer";

const noop = () => {};
const ids = (list) =>
  new Set((Array.isArray(list) ? list : []).map((item) => item?._id));

// Cart, saved and compare state for the showroom, through the same Redux
// actions and toasts the current shop cards use (useProduct), so the header
// counts, drawers, /compare and checkout all see the same data.
export default function useShowroomActions() {
  const dispatch = useDispatch();
  const { AddAndRemoveCart, AddAndRemoveFav } = useProduct();
  const cartData = useSelector((state) => state.cartData);
  const favData = useSelector((state) => state.favData);
  const compareData = useSelector((state) => state.compare);

  const cartIds = ids(cartData);
  const favIds = ids(favData);
  const compareList = Array.isArray(compareData) ? compareData : [];
  const compareIds = ids(compareList);

  const toggleCompare = useCallback(
    (product) => {
      if (compareIds.has(product?._id)) {
        dispatch({ type: "REMOVE_FROM_COMPARE", payload: product._id });
        return;
      }
      if (compareList.length >= MAX_COMPARE_ITEMS) {
        AquaToast({
          message: `Compare up to ${MAX_COMPARE_ITEMS} products at a time`,
          type: "info",
        });
        return;
      }
      dispatch({ type: "ADD_TO_COMPARE", payload: product });
    },
    [compareIds, compareList.length, dispatch],
  );

  return {
    inCart: (product) => cartIds.has(product?._id),
    isSaved: (product) => favIds.has(product?._id),
    inCompare: (product) => compareIds.has(product?._id),
    toggleCart: (product) => AddAndRemoveCart(product, noop),
    toggleSaved: (product) => AddAndRemoveFav(product, noop),
    toggleCompare,
    compareList,
    removeFromCompare: (id) =>
      dispatch({ type: "REMOVE_FROM_COMPARE", payload: id }),
  };
}
