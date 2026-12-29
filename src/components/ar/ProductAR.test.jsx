import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { renderToString } from "react-dom/server";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { productAr } from "@/utils/productAr";
import ProductARSection from "./ProductARSection";
import ProductARViewer from "./ProductARViewer";

vi.mock("@google/model-viewer", () => ({}));

const HOST = "https://res.cloudinary.com/aquakartproducts/raw/upload/v1";
const arData = (extra = {}) => ({
  placement: "wall",
  dimensionsMm: { width: 380, depth: 220, height: 890 },
  glb: { url: `${HOST}/a.glb` },
  usdz: { url: `${HOST}/a.usdz` },
  posterUrl: null,
  version: 1,
  ...extra,
});
const product = (ar) => ({ _id: "1", title: "Softener", ar });
const setAgent = (value) =>
  vi.spyOn(navigator, "userAgent", "get").mockReturnValue(value);
const IPHONE =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Version/18.0 Safari/604.1";
const ANDROID = "Mozilla/5.0 (Linux; Android 15; Pixel 9) Chrome/140.0";

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    getExtension: () => null,
  });
});
afterEach(() => vi.restoreAllMocks());

describe("productAr", () => {
  it("accepts only complete data from our storage over https", () => {
    expect(productAr(product(arData())).dimensions.height).toBe(890);
    expect(productAr(product(undefined))).toBeNull();
    expect(productAr(null)).toBeNull();
    for (const bad of [
      { glb: { url: "javascript:alert(1)" } },
      { glb: { url: "https://evil.test/a.glb" } },
      { glb: { url: "http://res.cloudinary.com/a.glb" } },
      { placement: "ceiling" },
      { dimensionsMm: { width: 380, height: 890 } },
    ])
      expect(productAr(product(arData(bad)))).toBeNull();
  });
});

describe("ProductARSection", () => {
  it("renders nothing for products without AR", () => {
    const { container } = render(
      <ProductARSection product={product()} title="Softener" />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it("server-renders the size without loading the viewer", () => {
    const html = renderToString(
      <ProductARSection product={product(arData())} title="Softener" />,
    );
    expect(html).toContain("Will it fit in your space?");
    expect(html).toContain("89 cm");
    expect(html).not.toContain("model-viewer");
  });

  it("opens Quick Look at fixed scale directly in the tap on iPhone", async () => {
    setAgent(IPHONE);
    vi.spyOn(DOMTokenList.prototype, "supports").mockReturnValue(true);
    let opened;
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      function click() {
        opened = {
          rel: this.rel,
          href: this.href,
          child: this.firstChild.tagName,
        };
      },
    );
    render(<ProductARSection product={product(arData())} title="Softener" />);
    fireEvent.click(screen.getByRole("button", { name: "View in your space" }));
    expect(opened).toEqual({
      rel: "ar",
      href: `${HOST}/a.usdz#allowsContentScaling=0`,
      child: "IMG",
    });
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("ProductARViewer", () => {
  const open = async (props = {}) => {
    const onClose = vi.fn();
    render(
      <ProductARViewer
        ar={productAr(product(arData(props.ar)))}
        title="Softener"
        onClose={onClose}
        {...props.viewer}
      />,
    );
    const model = await waitFor(() => {
      const el = document.querySelector("model-viewer");
      expect(el).not.toBeNull();
      return el;
    });
    const emit = (name, detail) =>
      act(() => model.dispatchEvent(new CustomEvent(name, { detail })));
    return { model, emit, onClose };
  };

  it("sets fixed scale and wall placement", async () => {
    const { model } = await open();
    expect(model.getAttribute("ar-scale")).toBe("fixed");
    expect(model.getAttribute("ar-placement")).toBe("wall");
    expect(model.getAttribute("ar-modes")).toBe(
      "webxr scene-viewer quick-look",
    );
  });

  it("switches AR on as a property, not as an empty string", async () => {
    // Like the real element: React writes `ar` to the property when one exists.
    if (!customElements.get("model-viewer"))
      customElements.define(
        "model-viewer",
        class extends HTMLElement {
          ar = false;
        },
      );
    const { model } = await open();
    expect(model.ar).toBe(true);
  });

  it("puts counter products on a horizontal surface", async () => {
    const { model } = await open({ ar: { placement: "under_counter" } });
    expect(model.getAttribute("ar-placement")).toBe("floor");
  });

  it("guides scanning, placing and lost tracking, and returns on exit", async () => {
    setAgent(ANDROID);
    const { model, emit } = await open();
    model.canActivateAR = true;
    model.activateAR = vi.fn().mockResolvedValue();
    emit("load");
    await userEvent.click(
      screen.getByRole("button", { name: "View in your space" }),
    );
    expect(model.activateAR).toHaveBeenCalledOnce();
    emit("ar-status", { status: "session-started" });
    expect(screen.getByRole("status")).toHaveTextContent(
      "Point your phone at the wall",
    );
    emit("ar-status", { status: "object-placed" });
    expect(screen.getByRole("status")).toHaveTextContent("Drag to move it");
    emit("ar-tracking", { status: "not-tracking" });
    expect(screen.getByRole("status")).toHaveTextContent("Lost track");
    emit("ar-tracking", { status: "tracking" });
    expect(screen.getByRole("status")).toHaveTextContent("Drag to move it");
    emit("ar-status", { status: "not-presenting" });
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("explains a refused camera and keeps the 3D view", async () => {
    setAgent(ANDROID);
    const { model, emit } = await open();
    model.canActivateAR = true;
    emit("load");
    emit("ar-status", { status: "failed" });
    expect(screen.getByRole("alert")).toHaveTextContent("Allow camera access");
    expect(document.querySelector("model-viewer")).not.toBeNull();
    expect(
      screen.getByRole("button", { name: "View in your space" }),
    ).toBeEnabled();
  });

  it("offers a retry when the model can't be downloaded", async () => {
    const { emit } = await open();
    emit("error", { type: "loadfailure" });
    expect(screen.getByRole("alert")).toHaveTextContent("didn't load");
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(document.querySelector("model-viewer")?.getAttribute("src")).toBe(
        `${HOST}/a.glb?retry=1`,
      ),
    );
  });

  it("tells unsupported phones and desktops what to do", async () => {
    const { model, emit } = await open({ viewer: { wantsAr: true } });
    model.canActivateAR = false;
    emit("load");
    expect(screen.getByText(/needs a phone/)).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "View in your space" }),
    ).toBeNull();
  });

  it("falls back when WebGL is missing", async () => {
    HTMLCanvasElement.prototype.getContext.mockReturnValue(null);
    render(
      <ProductARViewer
        ar={productAr(product(arData()))}
        title="Softener"
        onClose={() => {}}
      />,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "can't show 3D models",
    );
  });

  it("closes with Escape", async () => {
    const { onClose } = await open();
    await userEvent.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalled();
  });
});
