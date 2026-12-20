import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { useSelector } from "react-redux";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import {
  ArrowTopRightOnSquareIcon,
  ArrowUturnLeftIcon,
  ChevronDoubleRightIcon,
  HeartIcon,
  ShoppingCartIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline";
import {
  HeartIcon as HeartSolidIcon,
  ShoppingCartIcon as CartSolidIcon,
} from "@heroicons/react/24/solid";
import useCurrency from "@/utils/currency";
import useProduct from "@/utils/product";
import useDrawer from "@/utils/drawer";
import { FALLBACK_IMAGE } from "@/constants/images";
import { lockScroll } from "@/utils/scrollLock";

// Past this many pixels (or a quick flick) a released card leaves the deck.
const SWIPE_PX = 110;
const FLICK_SPEED = 600;
const FLY_PX = 700;
// Cards drawn behind the top one.
const STACK = 3;

// What each way does: right adds to cart, left adds to the wishlist; the
// skip button (no swipe) passes without either.
export const CART = 1;
export const WISH = -1;
const SKIP = 0;

const photoOf = (product) => {
  const photo = Array.isArray(product?.photos) ? product.photos[0] : null;
  const url =
    typeof photo === "string"
      ? photo
      : photo?.delivery_url || photo?.secure_url || photo?.url;
  return url || FALLBACK_IMAGE;
};

const hrefOf = (product) =>
  product?.slug
    ? `/product/${product.slug}`
    : product?._id
      ? `/product/${product._id}`
      : "/product";

const plainText = (value) =>
  typeof value === "string"
    ? value
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
    : "";

const titleOf = (product) =>
  String(product?.title || "").replace(/\s*\|\s*aquakart\s*$/i, "");

function Price({ product }) {
  const { formatCurrencyINR } = useCurrency;
  const sale = Number(product?.discountPrice);
  const original = Number(product?.price);
  const onSale = product?.discountPriceStatus && sale > 0 && sale < original;
  return (
    <p className="flex flex-wrap items-baseline gap-x-2">
      <span className="text-xl font-extrabold tracking-tight text-slate-900">
        {formatCurrencyINR(onSale ? sale : original)}
      </span>
      {onSale && (
        <>
          <span className="text-sm text-slate-400 line-through">
            {formatCurrencyINR(original)}
          </span>
          <span className="text-xs font-bold text-emerald-600">
            {Math.round(((original - sale) / original) * 100)}% off
          </span>
        </>
      )}
    </p>
  );
}

function CardFace({ product, viewLink = false }) {
  const description = plainText(
    product?.shortDescription || product?.description,
  );
  return (
    <>
      <div className="relative flex-1 overflow-hidden bg-gradient-to-b from-white to-slate-50">
        <img
          src={photoOf(product)}
          alt=""
          draggable={false}
          className="absolute inset-0 h-full w-full select-none object-contain p-6"
        />
        {viewLink && (
          <Link
            href={hrefOf(product)}
            aria-label={`View ${titleOf(product)}`}
            title="View product"
            onPointerDownCapture={(event) => event.stopPropagation()}
            className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-slate-600 shadow-sm ring-1 ring-slate-200 transition hover:text-slate-900"
          >
            <ArrowTopRightOnSquareIcon className="h-4 w-4" />
          </Link>
        )}
      </div>
      <div className="flex flex-col gap-1.5 p-5 pt-4">
        <h3 className="line-clamp-2 text-base font-bold leading-snug text-slate-900">
          {titleOf(product)}
        </h3>
        <Price product={product} />
        {description && (
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-500">
            {description}
          </p>
        )}
      </div>
    </>
  );
}

// The card on top: follows the finger or cursor, tilts as it goes, and shows
// CART / WISHLIST stamps. `fling` sends it off from the buttons or keys.
function TopCard({ product, fling, onGone, reduced }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 240], [-12, 12]);
  const cartOpacity = useTransform(x, [30, SWIPE_PX], [0, 1]);
  const wishOpacity = useTransform(x, [-SWIPE_PX, -30], [1, 0]);
  const gone = useRef(false);

  const leave = (dir) => {
    if (gone.current) return;
    gone.current = true;
    // Skip just moves on; the next card is already underneath.
    if (dir === SKIP) return onGone(SKIP);
    animate(x, dir * FLY_PX, {
      duration: reduced ? 0.01 : 0.32,
      ease: [0.3, 0.7, 0.4, 1],
      onComplete: () => onGone(dir),
    });
  };
  const leaveRef = useRef(leave);
  useEffect(() => {
    leaveRef.current = leave;
  });

  useEffect(() => {
    if (fling !== null) leaveRef.current(fling);
  }, [fling]);

  return (
    <motion.article
      aria-label={titleOf(product)}
      className="absolute inset-0 flex cursor-grab touch-none flex-col overflow-hidden rounded-3xl bg-white shadow-xl shadow-slate-900/10 ring-1 ring-slate-200 active:cursor-grabbing"
      style={{ x, rotate }}
      drag="x"
      dragElastic={0.9}
      dragMomentum={false}
      whileDrag={{ scale: 1.02 }}
      onDragEnd={(_, info) => {
        const { offset, velocity } = info;
        if (offset.x > SWIPE_PX || velocity.x > FLICK_SPEED) leave(CART);
        else if (offset.x < -SWIPE_PX || velocity.x < -FLICK_SPEED) leave(WISH);
        else animate(x, 0, { type: "spring", stiffness: 500, damping: 32 });
      }}
    >
      <motion.span
        aria-hidden="true"
        style={{ opacity: cartOpacity }}
        className="pointer-events-none absolute left-4 top-4 z-10 inline-flex -rotate-6 items-center gap-1.5 rounded-full bg-emerald-600 px-3 py-1.5 text-sm font-bold text-white shadow-lg"
      >
        <CartSolidIcon className="h-4 w-4" />
        Add to cart
      </motion.span>
      <motion.span
        aria-hidden="true"
        style={{ opacity: wishOpacity }}
        className="pointer-events-none absolute right-4 top-4 z-10 inline-flex rotate-6 items-center gap-1.5 rounded-full bg-rose-500 px-3 py-1.5 text-sm font-bold text-white shadow-lg"
      >
        <HeartSolidIcon className="h-4 w-4" />
        Wishlist
      </motion.span>
      <CardFace product={product} viewLink />
    </motion.article>
  );
}

function SavedList({ title, icon, items, action, onAction }) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <p className="flex items-center gap-2 text-sm font-semibold text-slate-800">
          {icon}
          {title}
          <span className="text-slate-400">{items.length}</span>
        </p>
        <button
          type="button"
          onClick={onAction}
          className="text-sm font-semibold text-emerald-700 hover:text-emerald-600"
        >
          {action}
        </button>
      </div>
      <ul className="flex flex-col gap-1.5">
        {items.map((product) => (
          <li key={product._id}>
            <Link
              href={hrefOf(product)}
              className="flex items-center gap-3 rounded-2xl bg-white p-2 ring-1 ring-slate-200 transition hover:ring-emerald-300"
            >
              <img
                src={photoOf(product)}
                alt=""
                className="h-12 w-12 shrink-0 rounded-xl object-contain"
              />
              <span className="line-clamp-2 min-w-0 flex-1 text-sm font-medium text-slate-800">
                {titleOf(product)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

// Products from a blog post as a deck of cards: swipe (or drag with the
// mouse) right to add to cart, left to add to the wishlist.
export default function ProductSwipeDeck({ products, open, onClose }) {
  const reduced = useReducedMotion();
  const cartData = useSelector((state) => state.cartData);
  const favData = useSelector((state) => state.favData);
  const { AddAndRemoveCart, AddAndRemoveFav } = useProduct();
  const { openCartDrawer, openFavDrawer } = useDrawer();
  const [index, setIndex] = useState(0);
  const [fling, setFling] = useState(null);
  // One entry per card passed: CART, WISH or SKIP.
  const [history, setHistory] = useState([]);
  const dialogRef = useRef(null);

  const deck = useMemo(() => {
    const seen = new Set();
    return (products || []).filter((p) => {
      if (!p?._id || seen.has(p._id)) return false;
      seen.add(p._id);
      return true;
    });
  }, [products]);

  const current = deck[index];
  const done = index >= deck.length;
  const carted = deck.filter((_, i) => history[i] === CART);
  const wished = deck.filter((_, i) => history[i] === WISH);

  const onGone = (dir) => {
    const product = deck[index];
    setFling(null);
    setHistory((h) => [...h.slice(0, index), dir]);
    // Both only ever add: a swipe never takes something out.
    if (
      product &&
      dir === CART &&
      !cartData?.some((c) => c._id === product._id)
    )
      AddAndRemoveCart(product, () => {});
    if (product && dir === WISH && !favData?.some((f) => f._id === product._id))
      AddAndRemoveFav(product, () => {});
    setIndex((i) => i + 1);
  };

  const send = (dir) => {
    if (done || fling !== null) return;
    setFling(dir);
  };

  // Undo shows the card again; what it added stays in the cart / wishlist.
  const undo = () => {
    if (!index) return;
    setFling(null);
    setHistory((h) => h.slice(0, index - 1));
    setIndex((i) => i - 1);
  };

  const restart = () => {
    setIndex(0);
    setHistory([]);
    setFling(null);
  };

  const openDrawer = (openIt) => {
    onClose();
    openIt();
  };

  // Keyboard: → cart, ← wishlist, ↓ skip, Backspace undo, Esc close.
  const keysRef = useRef({});
  useEffect(() => {
    keysRef.current = { send, undo, onClose };
  });
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      const k = keysRef.current;
      if (event.key === "Escape") k.onClose();
      else if (event.key === "ArrowRight") k.send(CART);
      else if (event.key === "ArrowLeft") k.send(WISH);
      else if (event.key === "ArrowDown") k.send(SKIP);
      else if (event.key === "Backspace") k.undo();
    };
    window.addEventListener("keydown", onKey);
    // Shared lock: the page behind keeps its exact scroll position.
    const unlock = lockScroll(dialogRef.current, { inertApp: false });
    dialogRef.current?.focus({ preventScroll: true });
    return () => {
      window.removeEventListener("keydown", onKey);
      unlock();
    };
  }, [open]);

  if (!open) return null;

  const behind = deck.slice(index + 1, index + STACK);

  // On the page body, above the header, bottom nav and chat launcher: a
  // full-screen overlay with the deck as a bottom sheet (phones) or a
  // centred card (desktop).
  return createPortal(
    <div
      className="aqua-deck-overlay fixed inset-0 z-[1000] flex items-end justify-center bg-slate-950/60 backdrop-blur-md sm:items-center sm:p-6"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Products in this article"
        tabIndex={-1}
        className="aqua-deck-sheet relative max-h-[100dvh] w-full overflow-y-auto overscroll-contain rounded-t-ak-sheet bg-slate-50 px-4 pt-3 shadow-2xl outline-none sm:max-w-sm sm:rounded-ak-sheet sm:p-5"
        style={{
          paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)",
        }}
      >
        {/* Grab handle: reads as a sheet on phones. */}
        <span
          aria-hidden="true"
          className="mx-auto mb-3 block h-1.5 w-10 rounded-full bg-slate-300 sm:hidden"
        />

        <div className="mb-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-base font-bold text-slate-900">
              {done ? "All done" : "Products in this article"}
            </p>
            <p className="text-xs text-slate-500">
              {done
                ? `${carted.length} in cart · ${wished.length} in wishlist`
                : `${index + 1} of ${deck.length}`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-slate-500 ring-1 ring-slate-200 transition hover:text-slate-900"
          >
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        {/* Progress: green went to cart, pink to the wishlist. */}
        <div className="mb-4 flex gap-1" aria-hidden="true">
          {deck.map((p, i) => (
            <span
              key={p._id}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i < index
                  ? history[i] === CART
                    ? "bg-emerald-500"
                    : history[i] === WISH
                      ? "bg-rose-400"
                      : "bg-slate-300"
                  : i === index
                    ? "bg-slate-800"
                    : "bg-slate-200"
              }`}
            />
          ))}
        </div>

        {!done ? (
          <>
            <div className="relative h-[min(430px,56dvh)] select-none sm:h-[440px]">
              {behind
                .map((product, i) => (
                  <div
                    key={product._id}
                    aria-hidden="true"
                    className="absolute inset-0 flex flex-col overflow-hidden rounded-3xl bg-white shadow-md ring-1 ring-slate-200 transition-transform duration-300"
                    style={{
                      transform: `translateY(${(i + 1) * 10}px) scale(${1 - (i + 1) * 0.045})`,
                      opacity: 1 - (i + 1) * 0.3,
                    }}
                  >
                    <CardFace product={product} />
                  </div>
                ))
                .reverse()}
              <TopCard
                key={`${current._id}-${index}`}
                product={current}
                fling={fling}
                onGone={onGone}
                reduced={reduced}
              />
            </div>

            {/* Same layout as the gesture: wishlist on the left, cart on
                the right; undo and skip in between. */}
            <div className="mt-6 grid grid-cols-[1fr_auto_auto_1fr] items-center gap-3">
              <button
                type="button"
                onClick={() => send(WISH)}
                aria-label="Add to wishlist"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-white text-sm font-semibold text-rose-500 ring-1 ring-rose-200 transition hover:bg-rose-50"
              >
                <HeartIcon className="h-5 w-5" />
                Wishlist
              </button>
              <button
                type="button"
                onClick={undo}
                disabled={!index}
                aria-label="Undo last swipe"
                title="Undo"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-800 disabled:opacity-30"
              >
                <ArrowUturnLeftIcon className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => send(SKIP)}
                aria-label="Skip"
                title="Skip"
                className="inline-flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-white hover:text-slate-800"
              >
                <ChevronDoubleRightIcon className="h-5 w-5" />
              </button>
              <button
                type="button"
                onClick={() => send(CART)}
                aria-label="Add to cart"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-emerald-600 text-sm font-semibold text-white shadow-md shadow-emerald-600/25 transition hover:bg-emerald-500"
              >
                <ShoppingCartIcon className="h-5 w-5" />
                Cart
              </button>
            </div>
            <p className="mt-3 text-center text-xs text-slate-400">
              Swipe left for wishlist · right for cart
            </p>
          </>
        ) : (
          <div className="flex flex-col gap-5">
            <SavedList
              title="Added to cart"
              icon={<CartSolidIcon className="h-5 w-5 text-emerald-600" />}
              items={carted}
              action="View cart"
              onAction={() => openDrawer(openCartDrawer)}
            />
            <SavedList
              title="In your wishlist"
              icon={<HeartSolidIcon className="h-5 w-5 text-rose-500" />}
              items={wished}
              action="View wishlist"
              onAction={() => openDrawer(openFavDrawer)}
            />
            {!carted.length && !wished.length && (
              <p className="rounded-2xl bg-white p-6 text-center text-sm text-slate-500 ring-1 ring-slate-200">
                Nothing added this time.
              </p>
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={restart}
                className="h-11 flex-1 rounded-full bg-white text-sm font-semibold text-slate-700 ring-1 ring-slate-200 transition hover:ring-emerald-300"
              >
                Start over
              </button>
              <button
                type="button"
                onClick={onClose}
                className="h-11 flex-1 rounded-full bg-slate-900 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body,
  );
}
