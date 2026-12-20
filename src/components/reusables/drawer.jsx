import { useId } from "react";
import { XMarkIcon } from "@heroicons/react/24/outline";
import AquaSheet from "./AquaSheet";

const drawerWidths = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-lg",
  xl: "max-w-xl",
};

// Cart, favourites, account and other side panels. A bottom sheet on phones
// (drag down to close), a floating side drawer from 640px. See AquaSheet for
// how the page behind is kept still.
export default function AquaReuseDrawer({
  open,
  close,
  title,
  description,
  eyebrow = "Aquakart",
  children,
  footer,
  size = "md",
}) {
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = description ? `${id}-description` : undefined;

  return (
    <AquaSheet
      open={open}
      onClose={close}
      desktopPlacement="side"
      widthClass={drawerWidths[size] || drawerWidths.md}
      labelledBy={titleId}
      describedBy={descriptionId}
    >
      {({ dragHandleProps, placement }) => (
        <>
          <div
            {...dragHandleProps}
            className={`relative flex shrink-0 items-start justify-between gap-5 border-b border-[rgba(11,22,40,0.07)] px-5 sm:px-6 ${
              placement === "bottom" ? "pb-4 pt-1" : "py-5 sm:py-6"
            }`}
          >
            <div className="min-w-0">
              {eyebrow ? (
                <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-[#0f766e]">
                  {eyebrow}
                </p>
              ) : null}
              <h2
                id={titleId}
                className="text-xl font-black tracking-[-0.03em] text-[#0b1628] sm:text-2xl"
              >
                {title}
              </h2>
              {description ? (
                <p
                  id={descriptionId}
                  className="mt-1.5 max-w-sm text-xs leading-5 text-slate-600"
                >
                  {description}
                </p>
              ) : null}
            </div>

            <button
              type="button"
              className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[rgba(11,22,40,0.05)] text-slate-600 transition-[background-color,color,transform] duration-150 hover:bg-[rgba(11,22,40,0.09)] hover:text-[#0b1628] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0f766e] active:scale-[0.94]"
              onClick={close}
              aria-label={`Close ${title || "panel"}`}
            >
              <XMarkIcon className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 sm:py-5">
            {children}
          </div>

          {footer ? (
            <div className="relative shrink-0 border-t border-[rgba(11,22,40,0.07)] bg-[#fbfaf7] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
              {footer}
            </div>
          ) : null}
        </>
      )}
    </AquaSheet>
  );
}
