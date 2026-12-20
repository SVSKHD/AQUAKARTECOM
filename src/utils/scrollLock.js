// One background lock for every sheet, drawer and dialog on the site.
//
// Why not `overflow: hidden` on <html>/<body>? On iOS Safari, changing the
// root's overflow while the page is scrolled makes the browser re-show its
// toolbars, which resizes the viewport: everything sized with dvh or pinned to
// the bottom (sheets, the bottom nav) moves, scroll events fire (our header
// auto-hides on them) and the page can be scrolled back on unlock. On desktop
// it also removes the scrollbar, shifting the page sideways.
//
// So the lock never touches the document's styles. It cancels the scroll
// gestures themselves (touchmove, wheel) unless they happen inside a
// scrollable area of an open overlay, and marks the app root `inert` so the
// background can't be focused or tapped. The page keeps its exact position,
// header, bottom nav and assistant included.

// Open overlay roots -> whether the app root should be inert for them.
const locks = new Map();
let listening = false;
let inertSetByUs = false;

const isScrollable = (el) => {
  const style = window.getComputedStyle(el);
  const y =
    /(auto|scroll)/.test(style.overflowY) && el.scrollHeight > el.clientHeight;
  const x =
    /(auto|scroll)/.test(style.overflowX) && el.scrollWidth > el.clientWidth;
  return y || x;
};

// Is this gesture inside an open overlay, on something that can scroll?
const allowed = (target) => {
  if (!(target instanceof Element)) return false;
  for (const root of locks.keys()) {
    if (!root.contains(target)) continue;
    // Text fields keep their own caret/selection gestures.
    if (target.closest("input, textarea, select, [contenteditable='true']"))
      return true;
    for (
      let el = target;
      el && el !== root.parentElement;
      el = el.parentElement
    ) {
      if (isScrollable(el)) return true;
      if (el === root) break;
    }
  }
  return false;
};

const block = (event) => {
  if (event.cancelable && !allowed(event.target)) event.preventDefault();
};

const appRoot = () =>
  document.getElementById("__next") || document.querySelector("body > div");

const LISTEN = { passive: false, capture: true };

// Sync listeners, `inert` and the <html data-aqua-overlay> flag to the open
// locks. The app root is inert only while every open overlay lives outside it
// (an overlay rendered inside the app would otherwise be disabled too).
const sync = () => {
  const open = locks.size > 0;
  if (open && !listening) {
    document.addEventListener("touchmove", block, LISTEN);
    document.addEventListener("wheel", block, LISTEN);
    listening = true;
  } else if (!open && listening) {
    document.removeEventListener("touchmove", block, LISTEN);
    document.removeEventListener("wheel", block, LISTEN);
    listening = false;
  }

  const root = appRoot();
  const wantInert = open && [...locks.values()].every(Boolean);
  if (root && wantInert && !root.hasAttribute("inert")) {
    root.setAttribute("inert", "");
    inertSetByUs = true;
  } else if (root && !wantInert && inertSetByUs) {
    root.removeAttribute("inert");
    inertSetByUs = false;
  }

  if (open) document.documentElement.dataset.aquaOverlay = "";
  else delete document.documentElement.dataset.aquaOverlay;
};

/**
 * Lock the page behind an overlay. `root` is the overlay's outermost element;
 * scrollable areas inside it keep scrolling. Returns the unlock function.
 * Locks nest: the page is released when the last one is.
 * @param {Element | null | undefined} root
 * @param {{ inertApp?: boolean }} [options] inertApp: make the app root inert
 *   (default). Pass false for overlays rendered inside the app root.
 */
export const lockScroll = (root, { inertApp = true } = {}) => {
  if (typeof document === "undefined" || !root) return () => {};
  locks.set(root, inertApp);
  sync();
  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks.delete(root);
    sync();
  };
};

// True while any overlay is open: scroll-driven UI (the header's auto-hide)
// should ignore scroll events then.
export const isScrollLocked = () => locks.size > 0;
