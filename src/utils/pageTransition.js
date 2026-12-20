// Page-to-page motion for the Pages Router storefront. When the path changes,
// the new page's content (.aqua-site-content) fades in with a short slide:
// from the right when going forward, from the left on browser Back. The
// header, bottom navigation and footer stay still, so the frame of the app
// reads as constant while its content changes.
//
// Web Animations on transform and opacity only, with no fill, so nothing is
// left on the element afterwards (fixed descendants and sticky toolbars are
// unaffected once it ends). Query-only and hash changes do not animate.
// Reduced motion gets a short fade with no movement.

const SELECTOR = ".aqua-site-content";
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

export const pathOf = (url = "") => String(url).split(/[?#]/)[0];

export function keyframesFor(direction, reduced) {
  if (reduced) return [{ opacity: 0.4 }, { opacity: 1 }];
  const x = direction === "back" ? -14 : 14;
  return [
    { opacity: 0, transform: `translate3d(${x}px, 0, 0)` },
    { opacity: 1, transform: "translate3d(0, 0, 0)" },
  ];
}

export function installPageTransitions(router) {
  if (typeof window === "undefined" || !router?.events) return () => {};
  let previous = pathOf(router.asPath);
  let direction = "forward";
  let running = null;

  const onPopState = () => {
    direction = "back";
  };
  const onComplete = (url) => {
    const next = pathOf(url);
    const changed = next !== previous;
    previous = next;
    const dir = direction;
    direction = "forward";
    if (!changed) return;
    const element = document.querySelector(SELECTOR);
    if (!element?.animate) return;
    const reduced = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    running?.cancel();
    running = element.animate(keyframesFor(dir, reduced), {
      duration: reduced ? 160 : 340,
      easing: EASE,
    });
  };

  window.addEventListener("popstate", onPopState);
  router.events.on("routeChangeComplete", onComplete);
  return () => {
    window.removeEventListener("popstate", onPopState);
    router.events.off("routeChangeComplete", onComplete);
    running?.cancel();
  };
}
