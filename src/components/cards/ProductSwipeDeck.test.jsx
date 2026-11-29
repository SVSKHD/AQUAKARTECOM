import { act, fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const addCart = vi.fn();
const addFav = vi.fn();
const openCartDrawer = vi.fn();
vi.mock("react-redux", () => ({
  useSelector: (pick) =>
    pick({ cartData: [{ _id: "c" }], favData: [{ _id: "w" }] }),
}));
vi.mock("@/utils/product", () => ({
  default: () => ({ AddAndRemoveCart: addCart, AddAndRemoveFav: addFav }),
}));
vi.mock("@/utils/drawer", () => ({
  default: () => ({ openCartDrawer, openFavDrawer: vi.fn() }),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));
// Fly-outs finish at once so each swipe lands synchronously.
vi.mock("framer-motion", async (orig) => {
  const real = await orig();
  return {
    ...real,
    useReducedMotion: () => true,
    animate: (value, to, opts) => {
      value.set(to);
      opts?.onComplete?.();
      return { stop() {} };
    },
  };
});

import ProductSwipeDeck from "./ProductSwipeDeck";

const products = [
  { _id: "a", title: "Kent Grand | Aquakart", price: 18500 },
  { _id: "b", title: "Kent Softener", price: 31500 },
  { _id: "d", title: "Sand Filter", price: 9000 },
  { _id: "a", title: "Kent Grand duplicate", price: 1 },
];

const press = async (label) => {
  await act(async () => {
    fireEvent.click(screen.getByLabelText(label));
  });
};

describe("ProductSwipeDeck", () => {
  beforeEach(() => {
    addCart.mockClear();
    addFav.mockClear();
  });

  it("renders nothing while closed", () => {
    const { container } = render(
      <ProductSwipeDeck products={products} open={false} onClose={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("right adds to cart, left to wishlist, skip adds nothing", async () => {
    render(<ProductSwipeDeck products={products} open onClose={() => {}} />);
    expect(screen.getByText("1 of 3")).toBeInTheDocument();

    await press("Add to cart");
    expect(addCart.mock.calls.map((c) => c[0]._id)).toEqual(["a"]);

    await press("Add to wishlist");
    expect(addFav.mock.calls.map((c) => c[0]._id)).toEqual(["b"]);

    await press("Skip");
    expect(addCart).toHaveBeenCalledTimes(1);
    expect(addFav).toHaveBeenCalledTimes(1);
    expect(screen.getByText("1 in cart · 1 in wishlist")).toBeInTheDocument();
    expect(screen.getByText("Added to cart")).toBeInTheDocument();
    expect(screen.getByText("In your wishlist")).toBeInTheDocument();
  });

  it("never removes what is already in the cart or wishlist", async () => {
    render(
      <ProductSwipeDeck
        products={[
          { _id: "c", title: "In cart", price: 1 },
          { _id: "w", title: "In wishlist", price: 1 },
        ]}
        open
        onClose={() => {}}
      />,
    );
    await act(async () => {
      fireEvent.keyDown(window, { key: "ArrowRight" });
    });
    await act(async () => {
      fireEvent.keyDown(window, { key: "ArrowLeft" });
    });
    expect(addCart).not.toHaveBeenCalled();
    expect(addFav).not.toHaveBeenCalled();
    expect(screen.getByText("1 in cart · 1 in wishlist")).toBeInTheDocument();
  });

  it("undo brings the last card back", async () => {
    render(<ProductSwipeDeck products={products} open onClose={() => {}} />);
    await press("Skip");
    expect(screen.getByText("2 of 3")).toBeInTheDocument();
    await press("Undo last swipe");
    expect(screen.getByText("1 of 3")).toBeInTheDocument();
  });

  it("opens the cart drawer from the summary and closes", async () => {
    const onClose = vi.fn();
    render(
      <ProductSwipeDeck
        products={[{ _id: "a", title: "Kent Grand", price: 1 }]}
        open
        onClose={onClose}
      />,
    );
    await press("Add to cart");
    fireEvent.click(screen.getByText("View cart"));
    expect(onClose).toHaveBeenCalled();
    expect(openCartDrawer).toHaveBeenCalled();
  });

  it("closes on Escape", () => {
    const onClose = vi.fn();
    render(<ProductSwipeDeck products={products} open onClose={onClose} />);
    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalled();
  });
});
