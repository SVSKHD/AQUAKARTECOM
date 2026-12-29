// "Will it fit in your space?": published size plus 3D and AR views. The 3D
// library and the model are only downloaded when a shopper opens them.

import { useCallback, useState, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { Box, ScanLine } from "lucide-react";
import {
  canUseQuickLook,
  cm,
  isPhoneOrTablet,
  openQuickLook,
  PLACEMENT_COPY,
  productAr,
} from "@/utils/productAr";

const ProductARViewer = dynamic(() => import("./ProductARViewer"), {
  ssr: false,
});

const noop = () => () => {};
const useOnPhone = () =>
  useSyncExternalStore(noop, isPhoneOrTablet, () => false);

const pill =
  "inline-flex h-12 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2 active:scale-[0.98]";

const ProductARSection = ({ product, title, image, className = "" }) => {
  const ar = productAr(product);
  // "3d" | "ar" while the viewer is open.
  const [view, setView] = useState(null);
  const onPhone = useOnPhone();
  const close = useCallback(() => setView(null), [setView]);
  if (!ar) return null;

  const { width, depth, height } = ar.dimensions;
  const openAr = () => {
    if (ar.usdz && canUseQuickLook()) openQuickLook(ar.usdz);
    else setView("ar");
  };

  return (
    <section
      aria-labelledby="ar-title"
      className={`rounded-3xl bg-[var(--aq-paper)] p-5 ring-1 ring-[var(--aq-line)] ${className}`}
    >
      <h2
        id="ar-title"
        className="font-[family-name:var(--font-bricolage)] text-[18px] font-semibold text-[var(--aq-navy)]"
      >
        Will it fit in your space?
      </h2>
      <p className="mt-1 text-[14px] leading-6 text-[var(--aq-ink-2)]">
        See it at its real size {PLACEMENT_COPY[ar.placement].where}, through
        your phone camera.
      </p>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          ["Width", width],
          ["Depth", depth],
          ["Height", height],
        ].map(([label, value]) => (
          <div key={label} className="rounded-xl bg-[var(--aq-frame)] py-2.5">
            <dt className="text-[12px] text-[var(--aq-ink-3)]">{label}</dt>
            <dd className="text-[14px] font-semibold tabular-nums text-[var(--aq-navy)]">
              {cm(value)}
            </dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={openAr}
          className={`${pill} bg-[var(--aq-navy)] text-white hover:bg-[#1a2c46]`}
        >
          <ScanLine size={17} aria-hidden="true" />
          View in your space
        </button>
        <button
          type="button"
          onClick={() => setView("3d")}
          className={`${pill} bg-[var(--aq-paper)] text-[var(--aq-navy)] ring-1 ring-[var(--aq-line-strong,var(--aq-line))] hover:bg-[var(--aq-frame)]`}
        >
          <Box size={17} aria-hidden="true" />
          View in 3D
        </button>
      </div>
      <p className="mt-3 text-[12px] leading-5 text-[var(--aq-ink-3)]">
        {onPhone
          ? "Aquakart never sees or stores your camera view. "
          : "To place it in your room, open this page on your phone. "}
        Plumbing and power points still need a site check.
      </p>
      {view ? (
        <ProductARViewer
          ar={ar}
          title={title}
          image={image}
          wantsAr={view === "ar"}
          onClose={close}
        />
      ) : null}
    </section>
  );
};

export default ProductARSection;
