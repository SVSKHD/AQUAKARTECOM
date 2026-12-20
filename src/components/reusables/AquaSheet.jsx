import {
  useEffect,
  useLayoutEffect,
  useRef,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { lockScroll } from "@/utils/scrollLock";

// The one overlay primitive behind every sheet, drawer and dialog.
//
// - Rendered through a portal on <body>, outside the app root, so no parent
//   transform, overflow or stacking context can move or clip it.
// - Only the backdrop and the panel animate. The page is locked without
//   touching its styles (see utils/scrollLock), so the background, header,
//   bottom nav and assistant stay exactly where they are.
// - Phones: a bottom sheet you can drag down to close. From 640px: a side
//   drawer ("side") or a centred dialog ("center").
// - Heights use svh (the viewport with browser toolbars shown), which never
//   changes while the sheet is open, plus the iOS safe areas.
// - Enter is a decelerating tween and the drag snap-back a critically damped
//   spring: nothing overshoots.
// - Focus moves into the panel without scrolling, Tab stays inside, Escape
//   closes the top-most overlay, and focus returns to where it was.

const useIsomorphicLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

const DESKTOP = "(min-width: 640px)";
const ENTER = [0.32, 0.72, 0, 1];
const EXIT = [0.4, 0, 1, 1];
// ζ ≈ 1.02: settles without overshoot.
const SNAP = { type: "spring", stiffness: 420, damping: 42, mass: 1 };
const DISMISS_DISTANCE = 0.28; // of the panel's height
const DISMISS_VELOCITY = 650;

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]), [contenteditable="true"]';

// Open sheets, oldest first: only the top one answers Escape and Tab.
const stack = [];

// Read on the first client render (no bottom-sheet flash on desktop); the
// server renders nothing, so there is no hydration mismatch.
const useMediaQuery = (query) =>
  useSyncExternalStore(
    (notify) => {
      const mq = window.matchMedia(query);
      mq.addEventListener?.("change", notify);
      return () => mq.removeEventListener?.("change", notify);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );

const noopSubscribe = () => () => {};
const useIsClient = () =>
  useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );

const variantsFor = (placement, reduced) => {
  if (reduced) {
    const fade = { duration: 0.16 };
    return {
      initial: { opacity: 0 },
      animate: { opacity: 1, transition: fade },
      exit: { opacity: 0, transition: fade },
    };
  }
  if (placement === "side")
    return {
      initial: { x: "calc(100% + 32px)" },
      animate: { x: 0, transition: { duration: 0.38, ease: ENTER } },
      exit: {
        x: "calc(100% + 32px)",
        transition: { duration: 0.24, ease: EXIT },
      },
    };
  if (placement === "center")
    return {
      initial: { opacity: 0, scale: 0.97, y: 8 },
      animate: {
        opacity: 1,
        scale: 1,
        y: 0,
        transition: { duration: 0.26, ease: ENTER },
      },
      exit: {
        opacity: 0,
        scale: 0.98,
        y: 4,
        transition: { duration: 0.16, ease: EXIT },
      },
    };
  return {
    initial: { y: "100%" },
    animate: { y: 0, transition: { duration: 0.36, ease: ENTER } },
    exit: { y: "100%", transition: { duration: 0.24, ease: EXIT } },
  };
};

const SheetLayer = ({
  onClose,
  desktopPlacement,
  widthClass,
  zIndex,
  labelledBy,
  describedBy,
  label,
  initialFocusRef,
  dragToDismiss,
  panelClassName,
  children,
}) => {
  const layerRef = useRef(null);
  const panelRef = useRef(null);
  const returnFocusRef = useRef(null);
  const mountedRef = useRef(false);
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const desktop = useMediaQuery(DESKTOP);
  const reduced = useReducedMotion();
  const placement = desktop ? desktopPlacement : "bottom";
  const variants = variantsFor(placement, reduced);
  const canDrag = placement === "bottom" && dragToDismiss && !reduced;

  const drag = useDragControls();
  const dragY = useMotionValue(0);
  // The backdrop fades as the sheet is pulled down.
  const dragFade = useTransform(dragY, [0, 400], [1, 0.35]);

  // Lock the page, trap focus and handle Escape for as long as the layer
  // exists (including its exit animation; reopening during the exit reuses it).
  useIsomorphicLayoutEffect(() => {
    const layer = layerRef.current;
    const panel = panelRef.current;
    const unlock = lockScroll(layer);
    const entry = { layer };
    stack.push(entry);

    mountedRef.current = true;
    // Where focus goes back to on close. Only something outside the sheet:
    // when React re-runs this effect (Strict Mode, or reopening during the
    // exit) focus is already inside, and that must not replace the opener.
    const opener = document.activeElement;
    if (opener instanceof HTMLElement && !layer.contains(opener))
      returnFocusRef.current = opener;
    const target = initialFocusRef?.current || panel;
    target?.focus({ preventScroll: true });

    const onKeyDown = (event) => {
      if (stack[stack.length - 1] !== entry) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...panel.querySelectorAll(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement,
      );
      if (!items.length) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel)) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    };
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      const index = stack.indexOf(entry);
      if (index >= 0) stack.splice(index, 1);
      unlock();
      // Give focus back, unless it has already moved somewhere real (e.g.
      // into another sheet that opened while this one was closing).
      mountedRef.current = false;
      const back = returnFocusRef.current;
      requestAnimationFrame(() => {
        // Still open (the effect was only re-run): keep focus where it is.
        if (mountedRef.current || !back?.isConnected) return;
        const active = document.activeElement;
        const lost = !active || active === document.body || !active.isConnected;
        if (lost || layer.contains(active)) back.focus({ preventScroll: true });
      });
    };
    // Mount/unmount only: props are read through refs.
  }, []);

  const panelPosition =
    placement === "side"
      ? "inset-y-0 right-0 flex w-full justify-end p-3 sm:p-4 lg:p-5"
      : placement === "center"
        ? "inset-0 flex items-center justify-center p-4"
        : "inset-x-0 bottom-0 flex justify-center px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2";

  const panelShape =
    placement === "side"
      ? `aqua-sheet-side h-full w-full ${widthClass} rounded-[1.75rem]`
      : placement === "center"
        ? `aqua-sheet-center w-full ${widthClass} rounded-[1.75rem]`
        : "aqua-sheet-bottom w-full max-w-xl rounded-[1.75rem]";

  return (
    <div
      ref={layerRef}
      className="fixed inset-0"
      style={{ zIndex }}
      data-aqua-sheet=""
    >
      <motion.div
        aria-hidden="true"
        className="absolute inset-0"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, transition: { duration: 0.26, ease: ENTER } }}
        exit={{ opacity: 0, transition: { duration: 0.22, ease: EXIT } }}
        onClick={() => onCloseRef.current?.()}
      >
        <motion.div
          className="absolute inset-0 bg-[rgba(11,22,40,0.42)]"
          style={{ opacity: canDrag ? dragFade : 1 }}
        />
      </motion.div>

      <div className={`pointer-events-none absolute ${panelPosition}`}>
        <motion.div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={labelledBy}
          aria-describedby={describedBy}
          aria-label={labelledBy ? undefined : label}
          tabIndex={-1}
          initial={variants.initial}
          animate={variants.animate}
          exit={variants.exit}
          style={canDrag ? { y: dragY } : undefined}
          drag={canDrag ? "y" : false}
          dragControls={drag}
          dragListener={false}
          dragConstraints={{ top: 0, bottom: 0 }}
          dragElastic={{ top: 0, bottom: 0.85 }}
          dragTransition={{
            bounceStiffness: SNAP.stiffness,
            bounceDamping: SNAP.damping,
          }}
          onDragEnd={(_, info) => {
            const height = panelRef.current?.offsetHeight || 600;
            if (
              info.offset.y > height * DISMISS_DISTANCE ||
              info.velocity.y > DISMISS_VELOCITY
            )
              onCloseRef.current?.();
          }}
          className={`pointer-events-auto relative flex flex-col overflow-hidden bg-[#fbfaf7] shadow-[0_24px_80px_rgba(11,22,40,0.28)] ring-1 ring-[rgba(11,22,40,0.06)] outline-none ${panelShape} ${panelClassName}`}
        >
          {placement === "bottom" ? (
            <div
              onPointerDown={canDrag ? (event) => drag.start(event) : undefined}
              className={`flex shrink-0 justify-center pb-1 pt-2.5 ${canDrag ? "cursor-grab touch-none active:cursor-grabbing" : ""}`}
            >
              <span
                aria-hidden="true"
                className="h-1.5 w-10 rounded-full bg-[rgba(11,22,40,0.16)]"
              />
            </div>
          ) : null}
          {children({
            // Spread on any non-scrolling area (a header) to let it start the
            // swipe-to-dismiss too.
            dragHandleProps: canDrag
              ? {
                  onPointerDown: (event) => drag.start(event),
                  style: { touchAction: "none" },
                }
              : {},
            placement,
          })}
        </motion.div>
      </div>
    </div>
  );
};

/**
 * @param {{
 *   open: boolean,
 *   onClose: () => void,
 *   desktopPlacement?: "side" | "center",
 *   widthClass?: string,
 *   zIndex?: number,
 *   labelledBy?: string,
 *   describedBy?: string,
 *   label?: string,
 *   initialFocusRef?: { current: HTMLElement | null },
 *   dragToDismiss?: boolean,
 *   panelClassName?: string,
 *   children: (api: { dragHandleProps: object, placement: string }) => any,
 * }} props
 */
export default function AquaSheet({
  open,
  onClose,
  desktopPlacement = "side",
  widthClass = "max-w-md",
  zIndex = 80,
  dragToDismiss = true,
  panelClassName = "",
  ...rest
}) {
  if (!useIsClient()) return null;

  return createPortal(
    <AnimatePresence>
      {open ? (
        <SheetLayer
          key="sheet"
          onClose={onClose}
          desktopPlacement={desktopPlacement}
          widthClass={widthClass}
          zIndex={zIndex}
          dragToDismiss={dragToDismiss}
          panelClassName={panelClassName}
          {...rest}
        />
      ) : null}
    </AnimatePresence>,
    document.body,
  );
}
