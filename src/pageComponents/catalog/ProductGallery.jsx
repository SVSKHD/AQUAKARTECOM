// Product photos: swipe or arrow between them, tap to open a full-screen
// viewer that zooms with pinch, double-tap, the wheel or the + / − buttons.

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Minus,
  Plus,
  X,
} from "lucide-react";
import LazyImage from "@/components/image/LazyImage";
import { lockScroll } from "@/utils/scrollLock";
import { EASE } from "./parts";

const SWIPE_DISTANCE = 60;
const SWIPE_VELOCITY = 400;
const MAX_ZOOM = 4;

const slide = {
  enter: (dir) => ({ x: dir > 0 ? "18%" : "-18%", opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir) => ({ x: dir > 0 ? "-18%" : "18%", opacity: 0 }),
};

const noop = () => () => {};
const useIsClient = () =>
  useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

/** Full-screen viewer with pinch-to-zoom and panning. */
const ZoomViewer = ({ images, index, alt, onIndex, onClose }) => {
  const layerRef = useRef(null);
  const closeRef = useRef(null);
  const stageRef = useRef(null);
  const pointers = useRef(new Map());
  const gesture = useRef(null);
  const lastTap = useRef(0);
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const reduced = useReducedMotion();

  const reset = useCallback(() => setView({ scale: 1, x: 0, y: 0 }), []);
  const go = useCallback(
    (step) => {
      reset();
      onIndex((index + step + images.length) % images.length);
    },
    [images.length, index, onIndex, reset],
  );

  useEffect(() => {
    const layer = layerRef.current;
    const unlock = lockScroll(layer);
    const previous = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowRight" && images.length > 1) go(1);
      else if (event.key === "ArrowLeft" && images.length > 1) go(-1);
      else if (event.key === "Tab") {
        const focusable = [...layer.querySelectorAll("button:not([disabled])")];
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      unlock();
      previous?.focus?.({ preventScroll: true });
    };
  }, [go, images.length, onClose]);

  const zoomTo = (scale, origin) =>
    setView((v) => {
      const next = clamp(scale, 1, MAX_ZOOM);
      if (next === 1) return { scale: 1, x: 0, y: 0 };
      // Keep the point under the finger/cursor where it is.
      const rect = stageRef.current.getBoundingClientRect();
      const ox = origin ? origin.x - rect.left - rect.width / 2 : 0;
      const oy = origin ? origin.y - rect.top - rect.height / 2 : 0;
      const ratio = next / v.scale;
      return {
        scale: next,
        x: ox - (ox - v.x) * ratio,
        y: oy - (oy - v.y) * ratio,
      };
    });

  const onPointerDown = (event) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    setActive(true);
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      gesture.current = {
        type: "pinch",
        distance: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y),
        scale: view.scale,
      };
    } else {
      gesture.current = {
        type: "pan",
        start: { x: event.clientX, y: event.clientY },
        from: { x: view.x, y: view.y },
      };
    }
  };

  const onPointerMove = (event) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.set(event.pointerId, {
      x: event.clientX,
      y: event.clientY,
    });
    const g = gesture.current;
    if (!g) return;
    const pts = [...pointers.current.values()];
    if (g.type === "pinch" && pts.length === 2) {
      const distance = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      zoomTo(g.scale * (distance / g.distance), {
        x: (pts[0].x + pts[1].x) / 2,
        y: (pts[0].y + pts[1].y) / 2,
      });
    } else if (g.type === "pan" && view.scale > 1) {
      setView((v) => ({
        ...v,
        x: g.from.x + event.clientX - g.start.x,
        y: g.from.y + event.clientY - g.start.y,
      }));
    }
  };

  const onPointerUp = (event) => {
    const g = gesture.current;
    pointers.current.delete(event.pointerId);
    if (pointers.current.size) return;
    gesture.current = null;
    setActive(false);
    if (g?.type !== "pan") return;
    const dx = event.clientX - g.start.x;
    const dy = event.clientY - g.start.y;
    const moved = Math.hypot(dx, dy);
    if (
      view.scale === 1 &&
      Math.abs(dx) > SWIPE_DISTANCE &&
      Math.abs(dx) > Math.abs(dy) &&
      images.length > 1
    ) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (moved < 8) {
      const now = Date.now();
      if (now - lastTap.current < 300) {
        zoomTo(view.scale > 1 ? 1 : 2.5, {
          x: event.clientX,
          y: event.clientY,
        });
        lastTap.current = 0;
      } else lastTap.current = now;
    }
  };

  const onWheel = (event) => {
    zoomTo(view.scale * (event.deltaY < 0 ? 1.15 : 1 / 1.15), {
      x: event.clientX,
      y: event.clientY,
    });
  };

  const button =
    "grid h-11 w-11 place-items-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40";

  return (
    <motion.div
      ref={layerRef}
      role="dialog"
      aria-modal="true"
      aria-label={`${alt}: photo ${index + 1} of ${images.length}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.2 } }}
      exit={{ opacity: 0, transition: { duration: 0.16 } }}
      className="fixed inset-0 z-[120] flex flex-col bg-[#0b1b2b] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]"
    >
      <div className="flex items-center justify-between gap-3 px-4 py-3 text-white">
        <p
          className="text-[13px] tabular-nums text-white/75"
          aria-live="polite"
        >
          {index + 1} / {images.length}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => zoomTo(view.scale / 1.5)}
            disabled={view.scale <= 1}
            aria-label="Zoom out"
            className={button}
          >
            <Minus size={18} />
          </button>
          <button
            type="button"
            onClick={() => zoomTo(view.scale * 1.5)}
            disabled={view.scale >= MAX_ZOOM}
            aria-label="Zoom in"
            className={button}
          >
            <Plus size={18} />
          </button>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close photos"
            className={button}
          >
            <X size={20} />
          </button>
        </div>
      </div>
      <div
        ref={stageRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
        className="relative min-h-0 flex-1 touch-none select-none overflow-hidden"
      >
        {/* The wrapper animates in; the inner element owns the zoom transform. */}
        <motion.div
          key={index}
          initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94 }}
          animate={{
            opacity: 1,
            scale: 1,
            transition: { duration: 0.3, ease: EASE },
          }}
          className="absolute inset-4 sm:inset-10"
        >
          <div
            className="absolute inset-0"
            style={{
              transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.scale})`,
              transition: active
                ? "none"
                : "transform 220ms cubic-bezier(0.22,1,0.36,1)",
            }}
          >
            <LazyImage
              src={images[index]}
              alt={`${alt}, photo ${index + 1}`}
              fill
              sizes="100vw"
              className="absolute inset-0"
              imgClassName="pointer-events-none object-contain"
            />
          </div>
        </motion.div>
      </div>
      {images.length > 1 ? (
        <div className="flex items-center justify-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={() => go(-1)}
            aria-label="Previous photo"
            className={button}
          >
            <ChevronLeft size={20} />
          </button>
          <p className="text-[12px] text-white/60">
            Pinch or double-tap to zoom
          </p>
          <button
            type="button"
            onClick={() => go(1)}
            aria-label="Next photo"
            className={button}
          >
            <ChevronRight size={20} />
          </button>
        </div>
      ) : null}
    </motion.div>
  );
};

const ProductGallery = ({ images = [], alt = "", badge = null }) => {
  const [[index, direction], setPage] = useState([0, 0]);
  const [viewerOpen, setViewerOpen] = useState(false);
  const reduced = useReducedMotion();
  const isClient = useIsClient();
  const dragged = useRef(false);
  const count = images.length;

  const go = (step) => setPage(([i]) => [(i + step + count) % count, step]);
  const select = (next) => setPage(([i]) => [next, next > i ? 1 : -1]);

  return (
    <div>
      <div
        data-gallery-stage
        className="relative aspect-square overflow-hidden rounded-ak-card bg-[var(--aq-frame)] sm:aspect-[5/4] lg:aspect-square"
      >
        <AnimatePresence initial={false} custom={direction} mode="popLayout">
          <motion.div
            key={index}
            custom={direction}
            variants={reduced ? undefined : slide}
            initial="enter"
            animate="center"
            exit="exit"
            transition={{ duration: 0.36, ease: EASE }}
            drag={count > 1 ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.18}
            onDragStart={() => {
              dragged.current = true;
            }}
            onDragEnd={(_, info) => {
              // A swipe must not also open the viewer on release.
              window.setTimeout(() => {
                dragged.current = false;
              }, 0);
              if (
                info.offset.x < -SWIPE_DISTANCE ||
                info.velocity.x < -SWIPE_VELOCITY
              )
                go(1);
              else if (
                info.offset.x > SWIPE_DISTANCE ||
                info.velocity.x > SWIPE_VELOCITY
              )
                go(-1);
            }}
            className="absolute inset-0 touch-pan-y"
          >
            <button
              type="button"
              onClick={() => {
                if (!dragged.current) setViewerOpen(true);
              }}
              aria-label={`Open photo ${index + 1} of ${count} full screen`}
              className="absolute inset-0 cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--aq-teal)]"
            >
              <LazyImage
                src={images[index]}
                alt={index === 0 ? alt : `${alt}, photo ${index + 1}`}
                fill
                priority={index === 0}
                sizes="(min-width:1024px) 50vw, 100vw"
                className="absolute inset-0"
                imgClassName="pointer-events-none object-contain p-[7%] mix-blend-multiply"
              />
            </button>
          </motion.div>
        </AnimatePresence>

        {badge ? (
          <div className="pointer-events-none absolute left-3 top-3 z-10">
            {badge}
          </div>
        ) : null}
        <span
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-3 z-10 grid h-10 w-10 place-items-center rounded-full bg-white/90 text-[var(--aq-navy)] shadow-[var(--ak-shadow-1)]"
        >
          <Expand size={16} />
        </span>

        {count > 1 ? (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Previous photo"
              className="absolute left-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[var(--aq-navy)] shadow-[var(--ak-shadow-1)] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] sm:grid"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Next photo"
              className="absolute right-3 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-[var(--aq-navy)] shadow-[var(--ak-shadow-1)] transition hover:bg-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)] sm:grid"
            >
              <ChevronRight size={18} />
            </button>
            {/* Position dots on phones, where the thumbnails are hidden. */}
            <div
              className="absolute inset-x-0 bottom-3 z-10 flex justify-center gap-1.5 sm:hidden"
              aria-hidden="true"
            >
              {images.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all duration-300 ${i === index ? "w-5 bg-[var(--aq-navy)]" : "w-1.5 bg-[var(--aq-navy)]/25"}`}
                />
              ))}
            </div>
          </>
        ) : null}
      </div>

      {count > 1 ? (
        <ul className="mt-3 hidden gap-2 sm:flex" aria-label="Product photos">
          {images.map((src, i) => (
            <li key={src + i}>
              <button
                type="button"
                onClick={() => select(i)}
                aria-label={`Show photo ${i + 1}`}
                aria-current={i === index ? "true" : undefined}
                className="relative block h-16 w-16 overflow-hidden rounded-xl bg-[var(--aq-frame)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--aq-teal)]"
              >
                <LazyImage
                  src={src}
                  alt=""
                  fill
                  sizes="64px"
                  className="absolute inset-0"
                  imgClassName="object-contain p-1.5 mix-blend-multiply"
                />
                {i === index ? (
                  <motion.span
                    layoutId="thumb-ring"
                    transition={{ type: "spring", stiffness: 420, damping: 36 }}
                    className="absolute inset-0 rounded-xl ring-2 ring-inset ring-[var(--aq-navy)]"
                  />
                ) : null}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {isClient
        ? createPortal(
            <AnimatePresence>
              {viewerOpen ? (
                <ZoomViewer
                  images={images}
                  index={index}
                  alt={alt}
                  onIndex={(i) => setPage([i, i > index ? 1 : -1])}
                  onClose={() => setViewerOpen(false)}
                />
              ) : null}
            </AnimatePresence>,
            document.body,
          )
        : null}
    </div>
  );
};

export default ProductGallery;
