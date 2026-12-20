import { Dialog, DialogPanel, DialogTitle } from "@headlessui/react";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { ArrowRight, RotateCcw, SlidersHorizontal, X } from "lucide-react";

const EASE_OUT = [0.22, 1, 0.36, 1];
const MORPH = { type: "spring", stiffness: 340, damping: 34, mass: 0.9 };
const GLASS_ID = "shop-filter-glass";

// Liquid glass: translucent enough to show the page moving beneath it, opaque
// enough that text keeps its contrast. Browsers without backdrop-filter get a
// near-solid surface instead (see .aqua-liquid-glass in globals.css).
const GLASS =
  "aqua-liquid-glass absolute inset-0 border border-white/80 bg-[rgba(248,252,251,0.78)] shadow-[0_18px_60px_rgba(2,6,23,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-slate-900/5 backdrop-blur-xl backdrop-saturate-150";

// A floating glass dock at the bottom of the shop. It opens the filters by
// growing into the bottom sheet: both share one glass layer (layoutId), so the
// sheet visibly comes out of the control that was tapped and returns into it.
export const FilterDock = ({
  open,
  onOpen,
  onClear,
  activeCount = 0,
  resultCount = 0,
}) => (
  <div className="pointer-events-none fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+5rem)] z-40 flex justify-center px-4 sm:bottom-6">
    <div
      className={`pointer-events-auto relative isolate flex items-center gap-1 rounded-full p-1.5 transition-opacity duration-150 ${
        open ? "opacity-0" : "opacity-100"
      }`}
    >
      {!open ? (
        <motion.span
          layoutId={GLASS_ID}
          transition={MORPH}
          style={{ borderRadius: 999 }}
          aria-hidden="true"
          className={`${GLASS} -z-10`}
        />
      ) : null}
      <button
        type="button"
        onClick={onOpen}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label={`Open filters${activeCount ? `, ${activeCount} active` : ""}`}
        tabIndex={open ? -1 : 0}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-slate-950 pl-4 pr-3 text-xs font-black text-white transition hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 active:scale-[0.97]"
      >
        <SlidersHorizontal size={16} aria-hidden="true" />
        Filters
        <span
          className={`grid h-5 min-w-5 place-items-center rounded-full px-1 text-[10px] tabular-nums ${
            activeCount ? "bg-emerald-400 text-slate-950" : "bg-white/15"
          }`}
        >
          {activeCount}
        </span>
      </button>
      <span
        aria-live="polite"
        className="px-3 text-[11px] font-black tabular-nums text-slate-700"
      >
        {resultCount} {resultCount === 1 ? "product" : "products"}
      </span>
      {activeCount ? (
        <button
          type="button"
          onClick={onClear}
          tabIndex={open ? -1 : 0}
          aria-label="Clear all filters"
          className="mr-0.5 grid h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:bg-white hover:text-rose-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.95]"
        >
          <RotateCcw size={15} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  </div>
);

// Pulled down past this distance (or flicked down), the sheet closes.
const DISMISS_OFFSET = 120;
const DISMISS_VELOCITY = 600;

export const FilterSheet = ({
  open,
  onClose,
  onReset,
  resultCount = 0,
  children,
}) => {
  const drag = useDragControls();

  return (
    <AnimatePresence>
      {open ? (
        <Dialog static open onClose={onClose} className="relative z-[80]">
          <motion.div
            aria-hidden="true"
            className="fixed inset-0 bg-slate-950/35"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: EASE_OUT }}
          />
          <div className="pointer-events-none fixed inset-x-0 bottom-0 flex justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-4">
            <DialogPanel
              as={motion.div}
              drag="y"
              dragControls={drag}
              dragListener={false}
              dragConstraints={{ top: 0, bottom: 0 }}
              dragElastic={{ top: 0, bottom: 0.7 }}
              onDragEnd={(_, info) => {
                if (
                  info.offset.y > DISMISS_OFFSET ||
                  info.velocity.y > DISMISS_VELOCITY
                )
                  onClose();
              }}
              className="pointer-events-auto relative isolate flex max-h-[85dvh] w-full max-w-xl flex-col"
            >
              <motion.div
                layoutId={GLASS_ID}
                transition={MORPH}
                style={{ borderRadius: 32 }}
                aria-hidden="true"
                className={`${GLASS} -z-10`}
              />
              <motion.div
                className="flex min-h-0 flex-1 flex-col"
                initial={{ opacity: 0, y: 12 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  transition: { duration: 0.26, delay: 0.08, ease: EASE_OUT },
                }}
                exit={{
                  opacity: 0,
                  transition: { duration: 0.12, ease: EASE_OUT },
                }}
              >
                <div
                  onPointerDown={(event) => drag.start(event)}
                  className="shrink-0 cursor-grab touch-none px-5 pb-3 pt-2.5 active:cursor-grabbing sm:px-6"
                >
                  <span
                    aria-hidden="true"
                    className="mx-auto block h-1.5 w-11 rounded-full bg-slate-300"
                  />
                  <div className="mt-3 flex items-start justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">
                        Smart catalogue
                      </span>
                      <DialogTitle className="mt-1 text-xl font-black tracking-[-0.04em] text-slate-950">
                        Tune your water solution
                      </DialogTitle>
                      <p className="mt-1 text-xs leading-5 text-slate-600">
                        Every choice updates the collection instantly.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={onClose}
                      aria-label="Close filters"
                      className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/80 text-slate-600 transition hover:bg-white hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.95]"
                    >
                      <X size={18} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-white/80 px-4 py-4 sm:px-5">
                  {children}
                </div>

                <div className="grid shrink-0 grid-cols-[0.75fr_1.25fr] gap-2.5 border-t border-white/80 p-4 sm:p-5">
                  <button
                    type="button"
                    onClick={onReset}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-xs font-black text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 active:scale-[0.98]"
                  >
                    <RotateCcw size={15} aria-hidden="true" /> Reset
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl border border-slate-950 bg-slate-950 px-4 text-xs font-black text-white transition hover:border-emerald-700 hover:bg-emerald-700 active:scale-[0.98]"
                  >
                    View {resultCount} products{" "}
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>
              </motion.div>
            </DialogPanel>
          </div>
        </Dialog>
      ) : null}
    </AnimatePresence>
  );
};
