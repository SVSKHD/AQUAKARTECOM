import { useId } from "react";
import AquaSheet from "@/components/reusables/AquaSheet";
import { ArrowRight, RotateCcw, SlidersHorizontal, X } from "lucide-react";

// Liquid glass: translucent enough to show the page moving beneath it, opaque
// enough that text keeps its contrast. Browsers without backdrop-filter get a
// near-solid surface instead (see .aqua-liquid-glass in globals.css).
const GLASS =
  "aqua-liquid-glass absolute inset-0 border border-white/80 bg-[rgba(248,252,251,0.78)] shadow-[0_18px_60px_rgba(2,6,23,0.18),inset_0_1px_0_rgba(255,255,255,0.9)] ring-1 ring-slate-900/5 backdrop-blur-xl backdrop-saturate-150";

// A floating glass dock at the bottom of the shop that opens the filters.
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
      <span aria-hidden="true" className={`${GLASS} -z-10 rounded-full`} />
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

// Filters in the shared sheet: a bottom sheet on phones (drag down to close),
// a side drawer from 640px. The page behind stays exactly where it was.
export const FilterSheet = ({
  open,
  onClose,
  onReset,
  resultCount = 0,
  children,
}) => {
  const id = useId();
  const titleId = `${id}-title`;
  return (
    <AquaSheet
      open={open}
      onClose={onClose}
      desktopPlacement="side"
      widthClass="max-w-lg"
      labelledBy={titleId}
    >
      {({ dragHandleProps, placement }) => (
        <>
          <div
            {...dragHandleProps}
            className={`shrink-0 px-5 sm:px-6 ${placement === "bottom" ? "pb-3" : "pb-3 pt-5"}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.18em] text-emerald-700">
                  Smart catalogue
                </span>
                <h2
                  id={titleId}
                  className="mt-1 text-xl font-black tracking-[-0.04em] text-slate-950"
                >
                  Tune your water solution
                </h2>
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  Every choice updates the collection instantly.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close filters"
                className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[rgba(11,22,40,0.05)] text-slate-600 transition hover:bg-[rgba(11,22,40,0.09)] hover:text-slate-950 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 active:scale-[0.95]"
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-[rgba(11,22,40,0.07)] px-4 py-4 sm:px-5">
            {children}
          </div>

          <div className="grid shrink-0 grid-cols-[0.75fr_1.25fr] gap-2.5 border-t border-[rgba(11,22,40,0.07)] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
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
        </>
      )}
    </AquaSheet>
  );
};
