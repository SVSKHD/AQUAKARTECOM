import { useRef } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  GitCompareArrows,
  Heart,
  ShoppingBag,
  Star,
} from "lucide-react";
import LazyImage from "@/components/image/LazyImage";
import {
  displayBrand,
  displayTitle,
  formatINR,
  photosOf,
  plainText,
  prettyLabel,
  pricing,
  productHref,
  stockOf,
} from "./catalog";
import { getProductReviewStats } from "@/utils/reviewStats";
import { flyToCart } from "./flyToCart";

const press = { scale: 0.96 };
const snappy = { type: "spring", stiffness: 520, damping: 34, mass: 0.8 };

export const SaveButton = ({ saved, onToggle, title, className = "" }) => (
  <motion.button
    type="button"
    whileTap={press}
    onClick={onToggle}
    aria-pressed={saved}
    aria-label={saved ? `Remove ${title} from saved` : `Save ${title}`}
    className={`grid h-10 w-10 place-items-center rounded-full bg-white/90 text-[var(--aq-navy)] shadow-[0_1px_2px_rgba(14,27,46,0.12)] transition-colors hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${className}`}
  >
    {/* Spring only on the state change, and only on the icon. */}
    <motion.span
      key={saved ? "on" : "off"}
      initial={{ scale: saved ? 0.6 : 1 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 600, damping: 18, mass: 0.6 }}
      className="grid place-items-center"
    >
      <Heart
        size={18}
        strokeWidth={1.8}
        className={saved ? "fill-[#c2410c] text-[#c2410c]" : ""}
      />
    </motion.span>
  </motion.button>
);

export const Rating = ({ product, className = "" }) => {
  const { ratingValue, ratingCount } = getProductReviewStats(product);
  if (!ratingValue) {
    return (
      <span className={`text-[12px] text-[var(--aq-ink-3)] ${className}`}>
        New in the showroom
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1 text-[12px] text-[var(--aq-ink-2)] ${className}`}
    >
      <Star
        size={13}
        className="fill-[var(--aq-gold)] text-[var(--aq-gold)]"
        aria-hidden="true"
      />
      <span className="font-semibold text-[var(--aq-navy)] tabular-nums">
        {ratingValue.toFixed(1)}
      </span>
      {ratingCount ? (
        <span className="tabular-nums">
          ({ratingCount}
          <span className="sr-only"> reviews</span>)
        </span>
      ) : null}
    </span>
  );
};

export const Price = ({ product, size = "md" }) => {
  const { price, mrp, saving } = pricing(product);
  return (
    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      <span
        className={`font-[family-name:var(--font-bricolage)] font-semibold tracking-[-0.02em] text-[var(--aq-navy)] tabular-nums ${
          size === "lg" ? "text-[28px]" : "text-[18px] sm:text-[19px]"
        }`}
      >
        {formatINR(price)}
      </span>
      {mrp ? (
        <span className="text-[12px] text-[var(--aq-ink-3)] line-through tabular-nums">
          <span className="sr-only">MRP </span>
          {formatINR(mrp)}
        </span>
      ) : null}
      {saving ? (
        <span className="text-[12px] font-semibold text-[var(--aq-gold-ink)] tabular-nums">
          Save {formatINR(saving)}
        </span>
      ) : null}
    </div>
  );
};

export const StockNote = ({ product }) => {
  const { inStock, count } = stockOf(product);
  if (!inStock) {
    return (
      <span className="text-[12px] font-medium text-[#b42318]">
        Out of stock
      </span>
    );
  }
  if (count !== null && count <= 3) {
    return (
      <span className="text-[12px] font-medium text-[var(--aq-gold-ink)]">
        Only {count} left
      </span>
    );
  }
  return null;
};

export const CartButton = ({ inCart, disabled, onClick, compact, label }) => (
  <motion.button
    type="button"
    whileTap={disabled ? undefined : press}
    onClick={onClick}
    disabled={disabled}
    aria-pressed={inCart}
    aria-label={label}
    className={`relative inline-flex h-10 min-w-0 items-center justify-center gap-1.5 overflow-hidden rounded-full px-4 text-[13px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-45 ${
      inCart
        ? "bg-[var(--aq-teal-soft)] text-[var(--aq-teal-ink)]"
        : "bg-[var(--aq-navy)] text-white hover:bg-[#1a2c46]"
    } ${compact ? "flex-1" : ""}`}
  >
    <AnimatePresence initial={false} mode="popLayout">
      <motion.span
        key={inCart ? "in" : "add"}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -8 }}
        transition={snappy}
        className="inline-flex items-center gap-1.5 whitespace-nowrap"
      >
        {inCart ? (
          <Check size={15} strokeWidth={2.2} />
        ) : (
          <ShoppingBag size={15} strokeWidth={1.9} />
        )}
        {inCart ? (
          "In cart"
        ) : compact ? (
          <span>
            Add<span className="hidden lg:inline"> to cart</span>
          </span>
        ) : (
          "Add to cart"
        )}
      </motion.span>
    </AnimatePresence>
  </motion.button>
);

export const CompareButton = ({ active, onClick, title, className = "" }) => (
  <motion.button
    type="button"
    whileTap={press}
    onClick={onClick}
    aria-pressed={active}
    aria-label={
      active ? `Remove ${title} from compare` : `Add ${title} to compare`
    }
    title={active ? "In compare" : "Compare"}
    className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] ${
      active
        ? "bg-[var(--aq-teal-soft)] text-[var(--aq-teal-ink)]"
        : "text-[var(--aq-ink-2)] hover:bg-[var(--aq-frame)]"
    } ${className}`}
  >
    <GitCompareArrows size={17} strokeWidth={1.8} />
  </motion.button>
);

const ShowroomCard = ({
  product,
  view = "grid",
  priority = false,
  subcategory = "",
  actions,
  onQuickView,
}) => {
  const frameRef = useRef(null);
  const title = displayTitle(product);
  const brand = displayBrand(product);
  const photo = photosOf(product)[0];
  const { inStock } = stockOf(product);
  const { percent } = pricing(product);
  const inCart = actions.inCart(product);
  const saved = actions.isSaved(product);
  const comparing = actions.inCompare(product);
  const detail = [brand, prettyLabel(subcategory)].filter(Boolean).join(" · ");

  const addToCart = () => {
    if (!inCart) flyToCart(frameRef.current);
    actions.toggleCart(product);
  };

  const frame = (
    <div
      ref={frameRef}
      className={`group/frame relative overflow-hidden rounded-[14px] bg-[var(--aq-frame)] ${
        view === "list"
          ? "aspect-square w-32 shrink-0 sm:w-44"
          : "aspect-[4/5] w-full"
      }`}
    >
      <button
        type="button"
        onClick={() => onQuickView(product, frameRef.current)}
        aria-label={`Quick view: ${title}`}
        aria-haspopup="dialog"
        className="absolute inset-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--aq-teal)]"
      >
        <LazyImage
          src={photo}
          alt={title}
          fill
          sizes={
            view === "list"
              ? "176px"
              : "(min-width:1280px) 22vw, (min-width:640px) 30vw, 46vw"
          }
          priority={priority}
          className="absolute inset-0"
          imgClassName="object-contain p-[9%] mix-blend-multiply transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] [@media(hover:hover)]:group-hover/frame:scale-[1.035]"
        />
        <span className="pointer-events-none absolute inset-x-3 bottom-3 hidden translate-y-1 rounded-full bg-white/92 py-2 text-center text-[12px] font-semibold text-[var(--aq-navy)] opacity-0 shadow-[0_1px_2px_rgba(14,27,46,0.1)] transition duration-200 [@media(hover:hover)]:block group-hover/frame:translate-y-0 group-hover/frame:opacity-100 group-focus-within/frame:translate-y-0 group-focus-within/frame:opacity-100">
          Quick view
        </span>
      </button>
      {percent ? (
        <span className="pointer-events-none absolute left-2.5 top-2.5 rounded-full bg-[var(--aq-paper)] px-2 py-1 text-[11px] font-semibold text-[var(--aq-navy)] tabular-nums">
          −{percent}%
        </span>
      ) : null}
      {!inStock ? (
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-[var(--aq-navy)]/80 py-1.5 text-center text-[11px] font-semibold text-white">
          Out of stock
        </span>
      ) : null}
      {view === "grid" ? (
        <SaveButton
          saved={saved}
          title={title}
          onToggle={() => actions.toggleSaved(product)}
          className="absolute right-2 top-2"
        />
      ) : null}
    </div>
  );

  if (view === "list") {
    return (
      <article className="flex gap-4 rounded-[18px] bg-[var(--aq-paper)] p-3 sm:gap-6 sm:p-4">
        {frame}
        <div className="flex min-w-0 flex-1 flex-col">
          <p className="text-[12px] text-[var(--aq-ink-2)]">{detail}</p>
          <h3 className="mt-0.5 text-[16px] font-semibold leading-snug text-[var(--aq-navy)] sm:text-[18px]">
            <Link
              href={productHref(product)}
              className="hover:underline hover:decoration-[var(--aq-gold)] hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
            >
              {title}
            </Link>
          </h3>
          <div className="mt-1 flex items-center gap-3">
            <Rating product={product} />
            <StockNote product={product} />
          </div>
          <p className="mt-2 hidden text-[13px] leading-6 text-[var(--aq-ink-2)] sm:line-clamp-2">
            {plainText(product?.description, 220)}
          </p>
          <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-3">
            <Price product={product} />
            <div className="flex items-center gap-1.5">
              <CompareButton
                active={comparing}
                title={title}
                onClick={() => actions.toggleCompare(product)}
              />
              <SaveButton
                saved={saved}
                title={title}
                onToggle={() => actions.toggleSaved(product)}
                className="!bg-transparent !shadow-none hover:!bg-[var(--aq-frame)]"
              />
              <CartButton
                inCart={inCart}
                disabled={!inStock && !inCart}
                onClick={addToCart}
                label={
                  inCart ? `Remove ${title} from cart` : `Add ${title} to cart`
                }
              />
            </div>
          </div>
        </div>
      </article>
    );
  }

  return (
    <article className="flex h-full flex-col">
      {frame}
      <div className="flex flex-1 flex-col px-0.5 pt-3">
        <p className="truncate text-[12px] text-[var(--aq-ink-2)]">{detail}</p>
        <h3 className="mt-0.5 line-clamp-2 min-h-[2.6em] text-[14px] font-semibold leading-[1.3] text-[var(--aq-navy)] sm:text-[15px]">
          <Link
            href={productHref(product)}
            className="hover:underline hover:decoration-[var(--aq-gold)] hover:underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
          >
            {title}
          </Link>
        </h3>
        <div className="mt-1 flex min-h-[18px] flex-wrap items-center gap-x-3">
          <Rating product={product} />
          <StockNote product={product} />
        </div>
        <div className="mt-2">
          <Price product={product} />
        </div>
        <div className="mt-auto flex items-center gap-1 pt-3">
          <CartButton
            compact
            inCart={inCart}
            disabled={!inStock && !inCart}
            onClick={addToCart}
            label={
              inCart ? `Remove ${title} from cart` : `Add ${title} to cart`
            }
          />
          <CompareButton
            active={comparing}
            title={title}
            onClick={() => actions.toggleCompare(product)}
            className="hidden sm:grid"
          />
        </div>
      </div>
    </article>
  );
};

export default ShowroomCard;
