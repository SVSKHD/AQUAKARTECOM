import { useId, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowUpRight, MessageCircle, X } from "lucide-react";
import AquaSheet from "@/components/reusables/AquaSheet";
import LazyImage from "@/components/image/LazyImage";
import {
  displayBrand,
  displayTitle,
  photosOf,
  plainText,
  prettyLabel,
  productHref,
  stockOf,
} from "./catalog";
import {
  CartButton,
  CompareButton,
  Price,
  Rating,
  SaveButton,
  StockNote,
} from "./ShowroomCard";
import { flyToCart } from "./flyToCart";

const EASE = [0.22, 1, 0.36, 1];

const Gallery = ({ photos, title }) => {
  const [index, setIndex] = useState(0);
  const current = photos[index] || photos[0];
  return (
    <div className="flex flex-col gap-2.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-[14px] bg-[var(--aq-frame)] sm:aspect-[4/5]">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.div
            key={current || "fallback"}
            initial={{ opacity: 0, scale: 1.02 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: EASE }}
            className="absolute inset-0"
          >
            <LazyImage
              src={current}
              alt={`${title}, photo ${index + 1} of ${Math.max(photos.length, 1)}`}
              fill
              sizes="(min-width:640px) 360px, 90vw"
              className="absolute inset-0"
              imgClassName="object-contain p-[8%] mix-blend-multiply"
            />
          </motion.div>
        </AnimatePresence>
      </div>
      {photos.length > 1 ? (
        <div
          className="flex gap-2 overflow-x-auto pb-0.5 [scrollbar-width:none]"
          role="group"
          aria-label="Photos"
        >
          {photos.map((photo, photoIndex) => (
            <button
              key={photo}
              type="button"
              onClick={() => setIndex(photoIndex)}
              aria-label={`Show photo ${photoIndex + 1}`}
              aria-pressed={photoIndex === index}
              className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-[10px] bg-[var(--aq-frame)] transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${
                photoIndex === index
                  ? "ring-1 ring-[var(--aq-navy)]"
                  : "opacity-70 hover:opacity-100"
              }`}
            >
              <LazyImage
                src={photo}
                alt=""
                fill
                sizes="56px"
                className="absolute inset-0"
                imgClassName="object-contain p-1.5 mix-blend-multiply"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
};

const QuickViewBody = ({
  product,
  subcategory,
  actions,
  onClose,
  onAskAqua,
  dragHandleProps,
  titleId,
}) => {
  const title = displayTitle(product);
  const photos = photosOf(product);
  const { inStock } = stockOf(product);
  const inCart = actions.inCart(product);
  const description = plainText(product?.description, 420);
  const detail = [displayBrand(product), prettyLabel(subcategory)]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      <div
        {...dragHandleProps}
        className="flex shrink-0 items-start justify-between gap-3 px-5 pb-2 pt-2 sm:px-6 sm:pt-5"
        style={dragHandleProps.style}
      >
        <div className="min-w-0">
          <p className="text-[12px] text-[var(--aq-ink-2)]">{detail}</p>
          <h2
            id={titleId}
            className="mt-0.5 font-[family-name:var(--font-bricolage)] text-[22px] font-semibold leading-tight tracking-[-0.02em] text-[var(--aq-navy)] sm:text-[26px]"
          >
            {title}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-[var(--aq-ink-2)] transition hover:bg-[var(--aq-frame)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
        >
          <X size={18} />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 sm:px-6">
        <div className="grid gap-5 sm:grid-cols-[minmax(0,0.95fr)_minmax(0,1fr)] sm:gap-7">
          <Gallery key={product?._id} photos={photos} title={title} />
          <div className="flex min-w-0 flex-col">
            <div className="flex flex-wrap items-center gap-3">
              <Rating product={product} />
              <StockNote product={product} />
            </div>
            <div className="mt-3">
              <Price product={product} size="lg" />
              <p className="mt-1 text-[12px] text-[var(--aq-ink-3)]">
                Inclusive of GST. Installation and delivery details at checkout.
              </p>
            </div>
            {description ? (
              <p className="mt-4 text-[14px] leading-6 text-[var(--aq-ink-2)]">
                {description}
              </p>
            ) : null}
            <div className="mt-4 flex flex-col gap-2 border-t border-[var(--aq-line)] pt-4 text-[13px]">
              <Link
                href={productHref(product)}
                className="inline-flex items-center gap-1.5 font-semibold text-[var(--aq-teal-ink)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
              >
                Full specifications and reviews <ArrowUpRight size={15} />
              </Link>
              <button
                type="button"
                onClick={() => onAskAqua(product)}
                className="inline-flex items-center gap-1.5 self-start font-semibold text-[var(--aq-navy)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
              >
                <MessageCircle size={15} /> Ask Aqua if it suits your home
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2 border-t border-[var(--aq-line)] bg-[var(--aq-paper)] px-5 pb-[max(0.85rem,env(safe-area-inset-bottom))] pt-3 sm:px-6">
        <SaveButton
          saved={actions.isSaved(product)}
          title={title}
          onToggle={() => actions.toggleSaved(product)}
          className="!bg-transparent !shadow-none ring-1 ring-[var(--aq-line)] hover:!bg-[var(--aq-frame)]"
        />
        <CompareButton
          active={actions.inCompare(product)}
          title={title}
          onClick={() => actions.toggleCompare(product)}
          className="ring-1 ring-[var(--aq-line)]"
        />
        <div className="flex flex-1 justify-end">
          <CartButton
            inCart={inCart}
            disabled={!inStock && !inCart}
            onClick={(event) => {
              if (!inCart) flyToCart(event.currentTarget);
              actions.toggleCart(product);
            }}
            label={
              inCart ? `Remove ${title} from cart` : `Add ${title} to cart`
            }
          />
        </div>
      </div>
    </>
  );
};

const QuickView = ({
  open,
  product,
  subcategory,
  actions,
  onClose,
  onAskAqua,
}) => {
  const titleId = useId();
  return (
    <AquaSheet
      open={open && Boolean(product)}
      onClose={onClose}
      desktopPlacement="center"
      widthClass="max-w-[860px]"
      labelledBy={titleId}
    >
      {({ dragHandleProps }) =>
        product ? (
          <QuickViewBody
            product={product}
            subcategory={subcategory}
            actions={actions}
            onClose={onClose}
            onAskAqua={onAskAqua}
            dragHandleProps={dragHandleProps}
            titleId={titleId}
          />
        ) : null
      }
    </AquaSheet>
  );
};

export default QuickView;
